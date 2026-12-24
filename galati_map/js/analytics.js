// Analytics privacy-friendly (GoatCounter) — fără cookieuri, fără date personale,
// fără cookie banner necesar (GoatCounter nu setează cookieuri și nu colectează PII).
//
// Activ din decembrie 2026, contul `vladionut`: statisticile se văd pe
// https://vladionut.goatcounter.com. Cu GC_CODE gol, scriptul nu face nimic.
// Ca să nu-ți numeri propriile vizite, deschide o dată în fiecare browser
// pagina cu #toggle-goatcounter la final.
(function () {
  'use strict';
  // count.js e servit local (vendor/goatcounter/count.v4.js, versiunea 4,
  // licență ISC), nu de pe gc.zgo.at: așa `script-src` din CSP rămâne
  // 'self'. CSP-ul permite doar trimiterea numărătorii către contul de mai
  // jos (`connect-src` pentru sendBeacon, `img-src` pentru rezerva veche).
  // La schimbarea codului, schimbă și adresa în CSP-ul din .htaccess.
  var GC_CODE = 'vladionut';
  if (!GC_CODE) return;

  var here = document.currentScript && document.currentScript.src;
  var endpoint = 'https://' + GC_CODE + '.goatcounter.com/count';
  var s = document.createElement('script');
  s.async = true;
  s.src = here ? new URL('../vendor/goatcounter/count.v4.js', here).href
               : 'vendor/goatcounter/count.v4.js';
  s.setAttribute('data-goatcounter', endpoint);
  document.head.appendChild(s);

  // SPA: index.html schimbă „paginile" prin hash (#stories, #about, …) fără
  // reload, deci GoatCounter ar număra o singură vizualizare. Trimitem manual
  // un count la fiecare schimbare de hash, cu calea = hash-ul.
  window.addEventListener('hashchange', function () {
    if (window.goatcounter && window.goatcounter.count) {
      window.goatcounter.count({
        path: location.pathname + location.hash,
        event: false,
      });
    }
  });
})();
