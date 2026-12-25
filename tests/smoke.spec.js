// Heritage Galați — smoke test: pagina principală se încarcă, harta randează,
// timeline-ul filtrează, detaliul se deschide. Rulează în CI înaintea
// deploy-ului (gate) — dacă pică, nu se livrează nimic.
//
// Principiu: aserțiuni pe COMPORTAMENT (apare/dispare/filtrează), nu pe
// valori exacte din date (numărul de locații crește săptămânal).
const { test, expect } = require('@playwright/test');

let consoleErrors;

test.beforeEach(async ({ page }) => {
  consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  // Determinism: service worker-ul e blocat din config (serviceWorkers:
  // 'block') — altfel la prima vizită boot.js face un reload automat pe
  // controllerchange, care pică nedeterminist în mijlocul testului. Aici
  // marcăm doar ghidul de onboarding ca văzut, ca overlay-ul lui să nu
  // consume primul Escape și să nu acopere UI-ul.
  await page.addInitScript(() => {
    try { localStorage.setItem('tg.tour.seen', '1'); } catch (e) {}
  });
  await page.goto('/index.html#map');
  // Aplicația e gata când lista de locații s-a populat
  await expect(page.locator('#list .item').first()).toBeVisible({ timeout: 20_000 });
});

test('harta se încarcă cu tile-uri, pinuri și listă — fără erori de consolă', async ({ page }) => {
  await expect(page.locator('#map .leaflet-tile').first()).toBeVisible({ timeout: 20_000 });
  expect(await page.locator('#list .item').count()).toBeGreaterThan(100);
  await expect(page.locator('#map .marker-bubble, #map .marker-cluster').first()).toBeVisible();
  // Filtrăm zgomotul de rețea (tile-uri externe care pot da timeout în CI)
  const realErrors = consoleErrors.filter((e) => !/net::|Failed to load resource/.test(e));
  expect(realErrors).toEqual([]);
});

test('timeline-ul are gradații generate din JSON și filtrează locațiile', async ({ page }) => {
  // Gradațiile vin din timeline_events.json (generate de JS, nu hardcodate)
  const events = page.locator('.timeline-events .event');
  expect(await events.count()).toBeGreaterThan(10);
  expect(await page.locator('.timeline-events .event.major').count()).toBeGreaterThan(3);

  const items = page.locator('#list .item');
  const initialItems = await items.count();
  await page.locator('#timeline-slider').evaluate((el) => {
    el.value = 1918;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // Overlay-ul de an apare instant; filtrarea rulează debounced (~80ms),
  // deci numărul de locații din listă scade la scurt timp după.
  await expect(page.locator('#map-year-overlay')).toBeVisible();
  await expect(page.locator('#year-num')).toHaveText('1918');
  await expect.poll(() => items.count(), { timeout: 5_000 }).toBeLessThan(initialItems);

  // Reset → înapoi la starea inițială
  await page.locator('#timeline-reset').click();
  await expect(page.locator('#map-year-overlay')).toBeHidden();
  await expect.poll(() => items.count(), { timeout: 5_000 }).toBe(initialItems);
});

test('click pe o locație deschide panoul de detaliu; Escape îl închide', async ({ page }) => {
  await page.locator('#list .item').first().click();
  const detail = page.locator('#detail');
  await expect(detail).toHaveAttribute('data-open', '1');
  await expect(detail.locator('h2')).not.toBeEmpty();
  // Click-ul deschide și popup-ul Leaflet al markerului, care (dacă apucă să
  // preia focusul) consumă primul Escape. Două apăsări acoperă ambele stări;
  // dacă gestionarea Escape e stricată de tot, nici a doua nu închide panoul.
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(detail).not.toHaveAttribute('data-open', '1');
});

test('deep link ?loc= deschide direct detaliul locației', async ({ page }) => {
  await page.goto('/index.html?loc=loc-113#map');
  const detail = page.locator('#detail');
  await expect(detail).toHaveAttribute('data-open', '1', { timeout: 15_000 });
  await expect(detail.locator('h2')).toContainText('Eminescu');
});

test('rigla nu arată clădiri dispărute fără an de construcție', async ({ page }) => {
  // Regresie: ramura „fără year_built" din passesTimeline întorcea
  // `timelineYear >= 1990` fără să se uite la status, așa că Restaurant
  // Canellos, Café Trocadero, Cofetăria Centrală și Manzavinatos apăreau pe
  // harta anilor 1990-2020 ca și cum ar sta în picioare. Nu au an de
  // construcție în surse, deci nu pot fi plasate în timp; ce se știe e că nu
  // mai există.
  const slider = page.locator('#timeline-slider');
  // „Cofetăria Manzavinatos”, nu doar „Manzavinatos”: Casa Manzavinatos de pe
  // Logofăt Tăutu 4 (loc-340) stă în picioare și apare corect la 1995-2010.
  const disparute = ['Canellos', 'Trocadero', 'Cofetăria Centrală', 'Cofetăria Manzavinatos'];
  for (const an of ['1995', '2010']) {
    await slider.fill(an);
    await page.waitForTimeout(400);
    const titluri = await page.locator('#list .item').allInnerTexts();
    const gasite = disparute.filter((d) => titluri.some((t) => t.includes(d)));
    expect(gasite, `clădiri dispărute afișate la anul ${an}`).toEqual([]);
  }
});

test('accesibilitate: skip link, un singur main, markere cu nume', async ({ page }) => {
  // beforeEach intră pe /index.html#map; pentru skip link contează intrarea
  // fără fragment, fiindcă navigarea la un fragment mută punctul de pornire al
  // tabulării pe elementul țintă și sare peste tot ce e înaintea lui.
  await page.goto('/index.html');
  await expect(page.locator('#list .item').first()).toBeVisible({ timeout: 20_000 });

  expect(await page.locator('main').count(), 'un singur landmark main').toBe(1);

  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#list')).toBeFocused();

  // Leaflet pune role="button" și tabindex="0" pe fiecare marker; fără
  // `options.title` un cititor de ecran anunța doar „button", de sute de ori.
  await page.waitForTimeout(800);
  const fara = await page.evaluate(() =>
    [...document.querySelectorAll('.leaflet-marker-icon')]
      .filter((e) => !e.className.includes('marker-cluster'))
      .filter((e) => !(e.getAttribute('aria-label') || e.getAttribute('title') || '').trim()).length);
  expect(fara, 'markere fără nume accesibil').toBe(0);
});

test('butonul Back al browserului închide detaliul, nu site-ul', async ({ page }) => {
  // Regresie: tot ce ținea de navigare folosea `replaceState`, deci nu se
  // adăuga nicio intrare în istoric. Pe telefon, unde Back e gestul principal,
  // o singură apăsare după deschiderea unei fișe abandona harta.
  await page.goto('/index.html');
  await expect(page.locator('#list .item').first()).toBeVisible({ timeout: 20_000 });
  const detail = page.locator('#detail');

  await page.locator('#list .item').first().click();
  await expect(detail).toHaveAttribute('data-open', '1');
  await expect.poll(() => new URL(page.url()).searchParams.get('loc'),
    { timeout: 5_000 }).toBeTruthy();

  await page.goBack();
  await expect(detail).not.toHaveAttribute('data-open', '1');
  expect(new URL(page.url()).searchParams.get('loc'), 'URL curățat').toBeNull();
  expect(page.url(), 'utilizatorul rămâne pe site').toContain('/index.html');
});

test('CSP-ul din .htaccess nu blochează nimic din aplicație', async ({ page }) => {
  // Politica e citită din configul real, ca testul și producția să nu poată
  // diverge: dacă cineva adaugă o sursă externă fără să o treacă în CSP, testul
  // pică aici, nu în browserul unui vizitator.
  const fs = require('fs');
  const path = require('path');
  const htaccess = fs.readFileSync(
    path.join(__dirname, '..', 'galati_map', '.htaccess'), 'utf8');
  const politici = [...htaccess.matchAll(
    /Header set Content-Security-Policy "([^"]+)"/g)].map((m) => m[1]);
  expect(politici.length, 'CSP definit în .htaccess').toBeGreaterThan(0);
  const csp = politici[0];   // prima e cea generală, pentru toate paginile

  const incalcari = [];
  page.on('console', (m) => {
    const t = m.text();
    if (/Content Security Policy|Refused to/i.test(t)) incalcari.push(t.slice(0, 200));
  });
  page.on('pageerror', (e) => incalcari.push('pageerror: ' + String(e).slice(0, 160)));
  await page.route('**/*', async (route) => {
    const raspuns = await route.fetch();
    const headers = { ...raspuns.headers() };
    if ((headers['content-type'] || '').includes('text/html')) {
      headers['content-security-policy'] = csp;
    }
    await route.fulfill({ response: raspuns, headers });
  });

  await page.goto('/index.html');
  await expect(page.locator('#list .item').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('#list .item').first().click();
  await expect(page.locator('#detail')).toHaveAttribute('data-open', '1');
  await page.locator('#timeline-slider').fill('1900');
  await page.waitForTimeout(1200);
  // Harta trebuie să aibă tile-uri: dacă img-src ar rata serverul de tile-uri, ar fi zero.
  await expect(page.locator('#map .leaflet-tile').first()).toBeVisible({ timeout: 15_000 });
  expect(incalcari, 'încălcări de CSP').toEqual([]);
});

test('o sursă singură se randează ca listă, nu ca titlu de secțiune', async ({ page }) => {
  // Regresie: `renderBlock` cerea două linii-bullet ca să facă `<ul>`, așa că
  // un bloc `SURSE:` cu o singură trimitere cădea pe regula de subtitlu (o
  // linie, sub 60 de caractere, fără punctuație finală). Zece fișe își afișau
  // bibliografia ca titlu de secțiune, cu majuscule.
  await page.goto('/index.html?loc=loc-157#map');
  const detail = page.locator('#detail');
  await expect(detail).toHaveAttribute('data-open', '1', { timeout: 20_000 });
  await page.waitForTimeout(600);
  const titluri = await detail.locator('h4').allInnerTexts();
  expect(titluri[titluri.length - 1], 'ultimul subtitlu').toBe('SURSE');
  const citareCaTitlu = titluri.filter((t) => /Dumitru, Sandel|Revista|Brudiu/.test(t));
  expect(citareCaTitlu, 'citări bibliografice randate ca subtitlu').toEqual([]);
});
