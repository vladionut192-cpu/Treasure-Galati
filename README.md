# Heritage Galați (Treasure Galați)

Hartă interactivă cu obiective de patrimoniu, clădiri istorice, fotografii de arhivă, tururi ghidate și treasure hunts din municipiul Galați. Aplicație 100% statică (HTML + ES Modules + JSON + Leaflet) — fără backend, fără bază de date.

**291 locații** documentate pe hartă · **14 categorii** (Case istorice, Palate & instituții, Lăcașuri de cult, Monumente & statui, Industrie & port, Comerț & hanuri, Educație & cultură, Spații verzi, Consulate, Comunități etnice, Cartiere & mahalale, Evenimente & bătălii, Personalități, Alte locuri) · **198 fotografii de arhivă** georeferențiate („Galațiul de altădată”) · **12 tururi tematice ghidate** · **4 trasee Treasure Hunt GPS** · **19 colecții tematice** (`lists.html`) · **34 hărți istorice și planuri** (`maps.html`) · **Reconstituire 3D/AR Piața Regală** (`piata-regala-ar.html`) · **Comic interactiv Bătălia de la Galați 1918** (`batalia-galati-1918.html`) · **timeline 1445–2026** cu populația interpolată și context istoric pe an (`cronologie.json`) · suport bilingv **RO / EN**.

## Structura proiectului

```
.
├── galati_map/                  # aplicația web statică (document root în producție)
│   ├── index.html               # SPA principală (Hartă, Povești, Despre, Contribuie)
│   ├── lists.html               # 19 colecții tematice și trasee curatoriate
│   ├── maps.html                # galerie cu 34 hărți istorice (6 cu overlay pe hartă)
│   ├── batalia-galati-1918.html # articol + bandă desenată interactivă (Bătălia din 1918)
│   ├── piata-regala-ar.html     # reconstituire 3D / AR (Three.js) pentru Piața Regală
│   ├── loc/                     # 624 pagini statice SEO pre-randate (RO + EN) per locație
│   ├── js/                      # arhitectură ES Modules (fără bundler)
│   │   ├── boot.js              # onboarding, quick-start modal, ghid interactiv
│   │   ├── main.js              # orchestrator și încărcare paralelă date
│   │   ├── i18n.js              # sistem bilingv RO/EN + dicționar UI
│   │   └── modules/             # core-map, timeline, layers, tours, hunts, altadata,
│   │                            # stories, events-page, mayor-panel, audio, chrome, admin
│   ├── styles/                  # CSS modular (tokens, base, layout, sidebar, map, detail, etc.)
│   ├── locations.json           # SURSĂ DE ADEVĂR — 291 locații cu metadate complete RO/EN
│   ├── locations-index.json     # index ușor (~300 KB) pentru încărcarea rapidă a pinurilor
│   ├── altadata.json            # 198 fotografii istorice cu coordonate și comparație Then & Now
│   ├── tours.json               # 12 tururi pietonale ghidate (RO/EN)
│   ├── tours_routes.json        # geometrii pietonale OSRM pre-calculate pentru tururi
│   ├── treasure_hunts.json      # 4 trasee Treasure Hunt cu verificare GPS și ghicitori
│   ├── stories.json             # povești și articole tematice
│   ├── events.json              # repere și evenimente istorice
│   ├── cronologie.json          # cronologie detaliată (1445–2026) + primari ai Galațiului
│   ├── cartiere.geojson         # 38 poligoane cartiere
│   └── valuri.geojson           # Valul lui Traian (LineString) + Dinogeția (Polygon)
├── scripts/                     # unelte de validare, indexare și mentenanță
│   ├── validate_data.py         # suite de validare JSON, referințe încrucișate, coordonate și imagini
│   ├── build_data_index.py      # generează locations-index.json din locations.json
│   ├── generate_static_pages.py # generează paginile SEO din galati_map/loc/ și sitemap.xml
│   ├── build_thumbnails.py      # generează miniaturi WebP (480px) în assets/thumbs/
│   ├── build_tour_routes.py     # calculează traseele pietonale în tours_routes.json
│   ├── build_css.py             # aplatizează @import-urile din styles/main.css pentru CI/deploy
│   ├── lint_content.py          # verifică respectarea formulei editoriale din CONTENT-STYLE.md
│   └── fix_years.py             # corecții deterministe de ani, status și categorii din REPERE
├── assets/
│   ├── images/                  # fotografii la rezoluție completă (commons, local, pubcrawl, etc.)
│   └── thumbs/                  # miniaturi WebP 480px generate automat
└── Surse/                       # cercetare documentară (extrase OCR .txt păstrate pentru grep)
```

### Foldere de lucru / sursă (netracked, nedeploiate)

Pe disc mai există câteva foldere cu **materiale brute** folosite la curatarea conținutului. Sunt ignorate de git (vezi `.gitignore`) și **nu** ajung pe site — doar versiunile finale, optimizate, intră în `assets/images/`:

| Folder | Conținut |
|--------|----------|
| `ocr/` | PDF scanat + script OCR (artefacte de procesare) |
| `Batalia de la Galati/` | imagini sursă + benzi desenate pentru articolul 1918 |
| `Poze galati/` | pool de fotografii istorice/social înainte de optimizare |
| `Branding si Grafice/` | surse de design (`.psd`, `.svg`) |
| `Pub Crawl - Traseu/` | poze full-res ale traseului (optimizate în `assets/images/pubcrawl/`) |
| `Surse/` | cercetare documentară (PDF-uri ignorate, `.txt` extras păstrat pentru grep) |
| `Aplicatia Treasure Galati/` | **arhivă** — prototip de aplicație mobilă (Node/React Native) abandonat; păstrat doar ca referință pentru conținutul Treasure Hunts |
| `design inspiration/` | **arhivă** — proiect React de referință vizuală; nu face parte din site |

## Cum rulez harta local

Aplicație 100% statică, dar `fetch()` și ES Modules cer un server HTTP. Din rădăcina proiectului:

```bash
python3 -m http.server 8000
```

Apoi:

- **Harta principală** — http://localhost:8000/galati_map/index.html
- **Povești & Evenimente** — http://localhost:8000/galati_map/index.html#stories
- **Despre proiect** — http://localhost:8000/galati_map/index.html#about
- **Contribuie** — http://localhost:8000/galati_map/index.html#contribute
- **Colecții tematice (19 liste)** — http://localhost:8000/galati_map/lists.html
- **Galerie hărți istorice (34 hărți)** — http://localhost:8000/galati_map/maps.html
- **Reconstituire 3D / AR Piața Regală** — http://localhost:8000/galati_map/piata-regala-ar.html
- **Bătălia de la Galați (1918)** — http://localhost:8000/galati_map/batalia-galati-1918.html

## Feature-uri pe hartă

- **Căutare fuzzy & filtre (RO/EN):** căutare instantanee cu Fuse.js (inclusiv fără diacritice și în limba engleză), filtre pe stare (Toate / În picioare / Demolate) și 14 categorii.
- **Timeline 1445–2026:** riglă istorică interactivă unde pinurile apar/dispar conform `year_built`/`year_demolished`, însoțite de **populația interpolată**, **primarul în funcție** și **evenimentele anului** (`cronologie.json`).
- **Galațiul de altădată (198 puncte foto):** strat cu fotografii de epocă și slider interactiv „Atunci / Acum” în fereastra de detaliu.
- **Overlay-uri istorice:** 6 hărți georeferențiate (Plan Director de Tragere 1916–1959, hărți austriece ~1900, Charta telegrafo-poștală 1865, hărți sovietice ~1950, harta Sfântul Gheorghe 1856) + galerie completă cu 34 de hărți în `maps.html`.
- **12 Tururi tematice & 4 Treasure Hunts:** trasee pietonale ghidate cu geometrii pe străzi și jocuri de orientare cu verificare prin GPS.
- **Valul lui Traian + Dinogeția + Cartiere:** straturi GeoJSON comutabile pentru fortificațiile antice și cele 38 de cartiere ale orașului.

## Date — schemă locație

```json
{
  "id": "loc-99",
  "title": "Casa Cuza Vodă (Muzeul Casa Cuza)",
  "title_en": "Cuza Vodă House (Cuza Museum)",
  "location": "str. Alexandru Ioan Cuza nr. 80",
  "location_en": "80 Alexandru Ioan Cuza St.",
  "lat": 45.4412876, "lon": 28.0577872,
  "category": "Case istorice",
  "excerpt": "Scurt rezumat …",
  "excerpt_en": "Short summary …",
  "description": "Text complet structurat cu REPERE și SURSE …",
  "description_en": "Full structured text in English …",
  "image": "../assets/images/commons/commons_loc-99_….jpg",
  "gallery": [],
  "year_built": 1862,
  "year_demolished": null,
  "status": "active",       // active | demolished | ruin | altered | lost | unknown
  "period": "port-liber",   // ancient | medieval | early-modern | port-liber | belle-epoque | interbelic | communist | modern
  "commons_credit": { "license": "CC BY-SA 3.0 ro", "uploader": "The1", "source_url": "..." }
}
```

## Workflow de editare și validare

`galati_map/locations.json` este sursa de adevăr. La încărcarea inițială, aplicația folosește indexul ușor `galati_map/locations-index.json` și încarcă `locations.json` la cerere.

După orice modificare în `locations.json`, regenerează indexul, paginile statice SEO și rulează validarea:

```bash
python3 scripts/build_data_index.py       # sincronizează locations-index.json
python3 scripts/generate_static_pages.py  # regenerează galati_map/loc/** și sitemap.xml
python3 scripts/validate_data.py          # validează toate fișierele JSON, coordonatele și imaginile
```

## Adăugare imagini locale (foto proprii)

```bash
# 1 imagine — devine primară (dacă pinul nu are deja una)
python3 scripts/add_photo.py loc-99 ~/Desktop/cuza.jpg

# mai multe — prima primară, restul în gallery[]
python3 scripts/add_photo.py loc-99 a.jpg b.jpg c.jpg

# explicit doar în galerie (păstrează primara existentă)
python3 scripts/add_photo.py --gallery loc-99 detail.jpg

# înlocuiește forțat imaginea primară
python3 scripts/add_photo.py --replace loc-99 better.jpg

# cu credit (autor + sursă)
python3 scripts/add_photo.py loc-99 photo.jpg \
    --credit "foto: Vlad Ionescu, 2026" \
    --source "https://example.com/photo"
```

Imaginile sunt redimensionate la max 1280px (cu `sips` pe macOS), salvate în `assets/images/local/`, atașate în `image` sau `gallery[]`, iar `index.html` sincronizat automat.

## Imagini din Wikimedia Commons (workflow în 3 pași)

Pentru pinurile fără imagine, un pipeline care caută candidate pe Commons și le lasă să le selectezi vizual:

```bash
python3 scripts/find_images.py     # → scripts/image_candidates.json (top 5 per pin)
python3 scripts/review_images.py   # → scripts/image_review.html — click vizual
# (în browser: descarcă image_decisions.json când ești gata)
python3 scripts/apply_images.py    # descarcă imagini la 1280px + actualizează locations.json
```

Sursele: [Historical monuments in Galați](https://commons.wikimedia.org/wiki/Category:Historical_monuments_in_Galați), Buildings, Postcards, History — toate cu licențe libere (CC-BY, CC-BY-SA, public domain). Atribuirea se păstrează în `commons_credit` per pin.

## Surse documentare

Cercetarea pinurilor s-a bazat pe:

- **Dumitru, Sandel** — *Galațiul, așa cum mi-l amintesc* (vol. V–X, ~25.000 pagini scanate)
- **Cilinca, Victor** — *Abecedar istoric gălățean*
- Revista *Dunărea de Jos* nr. 214 / decembrie 2019
- *„Royal Square and Corso of Galați”* (articol academic)
- [galati.wiki](https://www.galati.wiki/) — articole stub-uri
- [OpenStreetMap](https://www.openstreetmap.org) — geometrii Valul lui Traian, Dinogeția, Castrul Tirighina
- [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Galați) — fototecă publică

PDF-urile sunt ignorate de git (108MB), dar extracțiile OCR `.txt` (~11MB) sunt commit-ate pentru `grep`. Pentru regenerare:

```bash
cd Surse && python3 -m venv venv && source venv/bin/activate
pip install pypdf
python3 extract_pdfs.py
```

## Redactarea fișelor de locație

Formula unitară pentru câmpul `description` e definită în [CONTENT-STYLE.md](CONTENT-STYLE.md):
rezumat → `REPERE:` (fișă de date pe bullets) → 2-4 secțiuni narative → `SURSE:`.
Acolo sunt și regulile de ton (fără em dash, fără tipare AI) și lista de formulări interzise.

```bash
# ce fișe nu respectă formula, pe tipuri de abatere
python3 scripts/lint_content.py
python3 scripts/lint_content.py --id loc-8         # o singură fișă
python3 scripts/lint_content.py --show loc-8       # textul + problemele
python3 scripts/lint_content.py --lang en          # versiunea engleză
python3 scripts/lint_content.py --strict           # exit 1 la abateri (CI)

# rescriere în loturi
python3 scripts/export_batch.py --out /tmp/b --size 12 --only-bad
python3 scripts/lint_content.py --patch /tmp/b/patch-01.json   # autoverificare
python3 scripts/apply_content.py /tmp/b/patch-01.json          # scriere atomică
python3 scripts/validate_data.py
```

`apply_content.py` scrie într-un `.tmp` și face `replace()`, deci `locations.json`
(2,5 MB) nu poate rămâne trunchiat dacă procesul moare la mijloc. Refuză și
rescrierile care taie sub 40% din lungimea veche, în afară de `--allow-shrink`.

Regula care nu se încalcă: **nu se inventează fapte și nu se inventează surse.**
O fișă scurtă și onestă e preferabilă uneia lungite cu generalități. Vezi §2.3
„Forma scurtă" și §2.4 din CONTENT-STYLE.md.

## Miniaturi de imagine

Lista, popup-urile și coperțile folosesc miniaturi de 480px, nu originalele:

```bash
python3 scripts/build_thumbnails.py               # assets/images → assets/thumbs
python3 scripts/build_thumbnails.py --skip-existing  # doar imaginile noi (CI)
python3 scripts/build_thumbnails.py --prune        # curăță miniaturile orfane
```

`thumbUrl()` din `js/modules/core-map.js` face aceeași transformare de cale
(`/assets/images/` → `/assets/thumbs/` + `.webp`) și cade înapoi pe original
prin `onerror` dacă miniatura lipsește. `validate_data.py` semnalează lipsurile.

## Licență

Codul: MIT.
Datele: variabile per intrare — `commons_credit` și `local_credits` per locație păstrează atribuirea originală.
