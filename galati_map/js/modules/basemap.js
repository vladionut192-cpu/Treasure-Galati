// Heritage Galați — harta de bază (CARTO Voyager), sursa unică pentru harta
// principală (core-map.js) și mini-harta de verificare din vânători (hunts.js).
//
// Din octombrie 2026 CARTO cere cheie pentru basemaps; fără ea fiecare tile
// vine cu „API KEY REQUIRED”. Cheia e gratuită (proiect necomercial, până la
// 5M cereri/lună) și e publică prin natura ei, ca orice cheie de tile-uri: o
// protejează restricția de domeniu (ionpeblog.ro) setată în panoul CARTO, nu
// ascunderea. Cheia nouă se schimbă doar aici; paginile din _admin/ o au
// copiată separat (nu se publică).
export const BASEMAP_KEY = 'cb1_5v1g_1_26252ad602a1958982e20eb5';

export const BASEMAP_URL =
  `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${BASEMAP_KEY}`;

export const BASEMAP_OPTIONS = {
  maxZoom: 19,
  subdomains: 'abcd',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
};
