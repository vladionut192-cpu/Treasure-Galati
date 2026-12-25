// Heritage Galați — „Galați 1930: în jurul Parcului Eminescu”
// Scenă 3D aproximativă, construită din galati1930_scene.json:
// străzi (panglici), parc (iarbă, alei, copaci instanțiați), clădiri extrudate
// din contur cu acoperiș și fațadă procedurală, modele-erou procedurale din
// js/models3d/ (încărcate dinamic; dacă lipsesc, rămâne volumul extrudat).
// Nivelul de încredere e mereu vizibil: documentat / estimat / țesut generic.

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';

const SCENE_URL = 'galati1930_scene.json';
const FLOOR_H = 3.6;      // înălțime medie de nivel (m), pentru fallback
const BAY_W = 3.4;        // lățimea unei travee de fațadă (m)
const PARAPET_H = 0.8;

const COLORS = {
  background: 0xe9dfc8,
  horizon: 0xe9ddc2,
  ground: 0xe2d5b8,
  district: 0xd8caa8,
  street: 0x9a9080,
  grass: 0x7f9a5a,
  path: 0xd9c9a3,
  trunk: 0x5b4632,
  roofFlat: 0x7c766e,
  roofZinc: 0x8a8f93,
  roofTile: 0x9b5a3c,
  roofCopper: 0x6f8f86,
  filler: 0xa9a59d,
  outline: 0x6e4c1b,
  stone: 0xcfc6b4,
  bronze: 0x4a5a4e,
};

// ── Texte dinamice (panoul de detalii) ───────────────────────────────────────
const TXT = {
  ro: {
    documented: 'Documentată',
    estimated: 'Estimată',
    filler: 'Țesut urban generic',
    open_card: 'Deschide fișa',
    on_map: 'Vezi pe hartă',
    no_source: 'Fără notă de sursă.',
    load_error: 'Scena nu a putut fi încărcată. Reîncearcă mai târziu.',
    no_webgl: 'Browserul nu poate afișa scena 3D (WebGL indisponibil).',
    years_unknown: 'Ani necunoscuți',
  },
  en: {
    documented: 'Documented',
    estimated: 'Estimated',
    filler: 'Generic urban fabric',
    open_card: 'Open the card',
    on_map: 'View on map',
    no_source: 'No source note.',
    load_error: 'The scene could not be loaded. Please try again later.',
    no_webgl: 'Your browser cannot display the 3D scene (WebGL unavailable).',
    years_unknown: 'Years unknown',
  },
};
function isEn() {
  return (document.documentElement.lang || 'ro').toLowerCase().startsWith('en');
}
function tx(key) {
  return (isEn() ? TXT.en : TXT.ro)[key] || TXT.ro[key] || key;
}

// ── Proiecție lon/lat → metri locali (x = est, z = sud) ─────────────────────
let LAT0 = 45.436156, LON0 = 28.055088, KX = 1, KZ = 110540;
function setProjection(center) {
  LAT0 = center.lat; LON0 = center.lon;
  KX = Math.cos(LAT0 * Math.PI / 180) * 111320;
}
function toLocal(c) {
  return { x: (c[0] - LON0) * KX, z: -(c[1] - LAT0) * KZ };
}

// PRNG determinist (mulberry32): aceeași pădure la fiecare încărcare
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Geometrie 2D utilitară ───────────────────────────────────────────────────
function ringLocal(coords) {
  if (!Array.isArray(coords)) return [];
  const pts = coords.filter(c => Array.isArray(c) && c.length >= 2 && isFinite(c[0]) && isFinite(c[1])).map(toLocal);
  if (pts.length > 1) {
    const a = pts[0], b = pts[pts.length - 1];
    if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6) pts.pop();
  }
  return pts;
}
function signedArea(pts) { // în planul (x, -z): pozitiv = sens trigonometric
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += p.x * (-q.z) - q.x * (-p.z);
  }
  return s / 2;
}
function centroid(pts) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const f = p.x * q.z - q.x * p.z;
    a += f; cx += (p.x + q.x) * f; cz += (p.z + q.z) * f;
  }
  if (Math.abs(a) < 1e-9) {
    const n = pts.length || 1;
    return { x: pts.reduce((s, p) => s + p.x, 0) / n, z: pts.reduce((s, p) => s + p.z, 0) / n };
  }
  return { x: cx / (3 * a), z: cz / (3 * a) };
}
function pointInPoly(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if (((a.z > z) !== (b.z > z)) && (x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x)) inside = !inside;
  }
  return inside;
}
function distToSegment(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - a.x) * dx + (z - a.z) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + t * dx - x, pz = a.z + t * dz - z;
  return Math.sqrt(px * px + pz * pz);
}
// Dreptunghiul orientat minim (OBB): axa u = latura lungă
function orientedBox(pts) {
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (len < 1e-6) continue;
    const ux = (q.x - p.x) / len, uz = (q.z - p.z) / len;
    const vx = -uz, vz = ux;
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    for (const r of pts) {
      const a = r.x * ux + r.z * uz, b = r.x * vx + r.z * vz;
      if (a < minA) minA = a; if (a > maxA) maxA = a;
      if (b < minB) minB = b; if (b > maxB) maxB = b;
    }
    const area = (maxA - minA) * (maxB - minB);
    if (!best || area < best.area) {
      const ca = (minA + maxA) / 2, cb = (minB + maxB) / 2;
      best = { area, ux, uz, vx, vz, L: maxA - minA, W: maxB - minB,
        cx: ca * ux + cb * vx, cz: ca * uz + cb * vz };
    }
  }
  if (!best) return null;
  if (best.W > best.L) { // axa u devine latura lungă
    const { ux, uz, vx, vz, L, W } = best;
    best = { ...best, ux: vx, uz: vz, vx: -ux, vz: -uz, L: W, W: L };
  }
  return best;
}

// ── Acumulator de geometrie: îmbină mii de fețe într-un singur draw call ─────
class GeoAccumulator {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  get triCount() { return this.pos.length / 9; }
  addGeometry(geom, color) {
    const g = geom.index ? geom.toNonIndexed() : geom;
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(color.r, color.g, color.b);
    }
    if (g !== geom) g.dispose();
  }
  addTri(a, b, c, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    // fețele orizontale/înclinate privesc în sus: inversăm ordinea vârfurilor,
    // altfel DoubleSide ar întoarce normala în shader și acoperișul ar fi negru
    let verts = [a, b, c];
    if (ny < -0.01) { nx = -nx; ny = -ny; nz = -nz; verts = [a, c, b]; }
    for (const v of verts) {
      this.pos.push(v[0], v[1], v[2]);
      this.nor.push(nx, ny, nz);
      this.col.push(color.r, color.g, color.b);
    }
  }
  addQuad(a, b, c, d, color) { this.addTri(a, b, c, color); this.addTri(a, c, d, color); }
  // Patrulater cu normală impusă (pereți, borduri, cornișe): ordinea vârfurilor
  // se alege astfel încât fața din față să privească în direcția normalei
  addQuadN(a, b, c, d, n, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    const flip = gx * n[0] + gy * n[1] + gz * n[2] < 0;
    const order = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
    for (const v of order) {
      this.pos.push(v[0], v[1], v[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.col.push(color.r, color.g, color.b);
    }
  }
  // uvScale: UV planare în metri (x/scale, z/scale), pentru texturi de pavaj
  build(opts) {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (opts && opts.uvScale) {
      const uv = new Float32Array((this.pos.length / 3) * 2);
      for (let i = 0, j = 0; i < this.pos.length; i += 3, j += 2) {
        uv[j] = this.pos[i] / opts.uvScale; uv[j + 1] = this.pos[i + 2] / opts.uvScale;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    g.computeBoundingSphere();
    return g;
  }
}

// Panglică plată (stradă / alee) dintr-o polilinie, cu îmbinări în colț
function addRibbon(acc, pts, width, y, color) {
  if (pts.length < 2) return;
  const hw = width / 2;
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = 0, dz = 0;
    if (i > 0) { const l = Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z) || 1; dx += (pts[i].x - prev.x) / l; dz += (pts[i].z - prev.z) / l; }
    if (i < pts.length - 1) { const l = Math.hypot(next.x - pts[i].x, next.z - pts[i].z) || 1; dx += (next.x - pts[i].x) / l; dz += (next.z - pts[i].z) / l; }
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let nx = -dz, nz = dx;
    // corecție de colț (miter), limitată
    let scale = 1;
    if (i > 0 && i < pts.length - 1) {
      const sx = pts[i].x - prev.x, sz = pts[i].z - prev.z;
      const sl = Math.hypot(sx, sz) || 1;
      const cos = Math.abs(nx * (-sz / sl) + nz * (sx / sl));
      scale = Math.min(1 / Math.max(cos, 0.4), 2.5);
    }
    left.push([pts[i].x + nx * hw * scale, y, pts[i].z + nz * hw * scale]);
    right.push([pts[i].x - nx * hw * scale, y, pts[i].z - nz * hw * scale]);
  }
  for (let i = 0; i < pts.length - 1; i++) acc.addQuad(left[i], right[i], right[i + 1], left[i + 1], color);
  // capete rotunjite simple (evită golurile la intersecții)
  for (const i of [0, pts.length - 1]) {
    const c = pts[i], seg = 8;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      acc.addTri([c.x, y, c.z], [c.x + Math.cos(a0) * hw, y, c.z + Math.sin(a0) * hw], [c.x + Math.cos(a1) * hw, y, c.z + Math.sin(a1) * hw], color);
    }
  }
}

// ── Texturi procedurale de fațadă (cache după stil + niveluri + hașură + vitrine)
// O textură = O SINGURĂ TRAVEE (lățime ~BAY_W m) × toate nivelurile. UV-urile
// pereților sunt calculate în metri (număr întreg de travei pe fiecare latură),
// deci ferestrele rămân la ~3,5-4 m distanță indiferent de mărimea clădirii.
const textureCache = new Map();
function facadeTexture(style, floors, hatched, shop, renderer) {
  floors = Math.max(1, Math.min(8, Math.round(floors || 1)));
  const key = `${style}|${floors}|${hatched ? 1 : 0}|${shop ? 1 : 0}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const W = 128, FH = 128, H = FH * floors;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#f7f2e8'; g.fillRect(0, 0, W, H);

  const glass = (x, y, w, h, mullions = 1) => {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#4d565c'); gr.addColorStop(0.45, '#2c3236'); gr.addColorStop(1, '#22272a');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = '#e9e2d4';
    for (let k = 1; k <= mullions; k++) g.fillRect(x + (w * k) / (mullions + 1) - 1, y, 2, h);
    g.fillRect(x, y + h * 0.3, w, 2); // traversă (ochi de sus)
  };
  const sill = (x, y, w) => { g.fillStyle = '#d4c9b5'; g.fillRect(x - 3, y, w + 6, 4); g.fillStyle = 'rgba(70,52,30,.25)'; g.fillRect(x - 3, y + 4, w + 6, 2); };
  const rustication = (top, h, vertical) => {
    g.fillStyle = 'rgba(90, 68, 40, .16)';
    for (let y = top + 12; y < top + h - 8; y += 14) g.fillRect(0, y, W, 2);
    if (vertical) {
      let row = 0;
      for (let y = top + 12; y < top + h - 8; y += 14, row++) {
        for (let x = (row % 2) * 16; x < W; x += 32) g.fillRect(x, y - 12, 2, 12);
      }
    }
  };

  if (style === 'church') {
    // ferestre înalte, arcuite, pe toată înălțimea
    const wh = Math.min(H * 0.55, FH * 1.6);
    const y0 = H - FH * 0.25 - wh;
    g.fillStyle = '#e8e0d0'; g.fillRect(W * 0.33, y0 - 4, W * 0.34, wh + 8);
    glass(W * 0.38, y0 + W * 0.12, W * 0.24, wh - W * 0.12, 0);
    g.fillStyle = '#2c3236';
    g.beginPath(); g.arc(W * 0.5, y0 + W * 0.12, W * 0.12, Math.PI, 0); g.fill();
    g.fillStyle = '#d8cfbf'; g.fillRect(0, H - 10, W, 10);
  } else {
    for (let f = 0; f < floors; f++) {
      const top = H - (f + 1) * FH; // nivelul 0 = parter, jos
      if (f === 0) {
        // ── parter: soclu, bosaj, vitrină sau ferestre/ușă
        g.fillStyle = style === 'interwar' || style === 'cubist' ? '#ece6da' : '#e3dacb';
        g.fillRect(0, top, W, FH);
        if (style === 'neoclassic') rustication(top, FH, true);
        else if (style === 'eclectic') rustication(top, FH, false);
        g.fillStyle = '#b8ad99'; g.fillRect(0, H - 10, W, 10); // soclu
        if (shop) {
          g.fillStyle = '#4a3524'; g.fillRect(W * 0.08, top + FH * 0.2, W * 0.84, FH * 0.72 - 10);
          glass(W * 0.12, top + FH * 0.3, W * 0.76, FH * 0.6 - 12, 2);
          g.fillStyle = '#3a3329'; g.fillRect(W * 0.08, top + FH * 0.1, W * 0.84, FH * 0.1); // firmă
          g.fillStyle = 'rgba(240, 226, 190, .75)';
          for (let x = W * 0.16; x < W * 0.8; x += 9) g.fillRect(x, top + FH * 0.135, 5, FH * 0.035);
        } else if (style === 'interwar' || style === 'cubist') {
          glass(W * 0.12, top + FH * 0.3, W * 0.76, FH * 0.46, 2);
          sill(W * 0.12, top + FH * 0.76, W * 0.76);
        } else if (style === 'neoclassic') {
          g.fillStyle = '#efe8da'; g.fillRect(W * 0.3, top + FH * 0.24, W * 0.4, FH * 0.62);
          glass(W * 0.34, top + FH * 0.32, W * 0.32, FH * 0.5);
          g.fillStyle = '#2c3236'; g.beginPath(); g.arc(W * 0.5, top + FH * 0.33, W * 0.16, Math.PI, 0); g.fill();
          g.fillStyle = '#d8cfbd'; g.fillRect(W * 0.47, top + FH * 0.12, W * 0.06, FH * 0.08); // cheie de boltă
          sill(W * 0.34, top + FH * 0.82, W * 0.32);
        } else {
          glass(W * 0.34, top + FH * 0.28, W * 0.32, FH * 0.52);
          sill(W * 0.34, top + FH * 0.8, W * 0.32);
          if (style === 'generic') { g.fillStyle = '#6f6b58'; g.fillRect(W * 0.22, top + FH * 0.28, W * 0.1, FH * 0.52); g.fillRect(W * 0.68, top + FH * 0.28, W * 0.1, FH * 0.52); }
        }
        // brâu peste parter
        g.fillStyle = '#cfc4b0'; g.fillRect(0, top, W, 8);
        g.fillStyle = 'rgba(70, 52, 30, .3)'; g.fillRect(0, top + 8, W, 2);
        continue;
      }
      // ── etaje
      if (style === 'cubist' || style === 'interwar') {
        // benzi orizontale de ferestre, aproape continue de la o travee la alta
        glass(W * 0.06, top + FH * 0.3, W * 0.88, FH * 0.4, 2);
        g.fillStyle = '#ddd5c6'; g.fillRect(0, top + FH * 0.7, W, 5);   // solbanc continuu
        g.fillStyle = 'rgba(70, 52, 30, .22)'; g.fillRect(0, top + FH * 0.7 + 5, W, 2);
        g.fillStyle = '#e9e3d7'; g.fillRect(0, top + FH * 0.26, W, 4);   // buiandrug
        if (style === 'cubist') { g.fillStyle = 'rgba(70,52,30,.12)'; g.fillRect(0, top + FH - 3, W, 3); }
      } else if (style === 'neoclassic') {
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, top, 7, FH); g.fillRect(W - 7, top, 7, FH); // pilaștri
        g.fillStyle = '#ece4d4'; g.fillRect(W * 0.3, top + FH * 0.22, W * 0.4, FH * 0.6);  // ancadrament
        g.fillStyle = 'rgba(70,52,30,.25)'; g.fillRect(W * 0.7, top + FH * 0.22, 2, FH * 0.6);
        glass(W * 0.34, top + FH * 0.26, W * 0.32, FH * 0.52);
        sill(W * 0.34, top + FH * 0.8, W * 0.32);
        if (f === 1) { // fronton triunghiular peste ferestrele etajului 1
          g.fillStyle = '#e6ddcc'; g.strokeStyle = 'rgba(90,70,45,.55)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(W * 0.26, top + FH * 0.2); g.lineTo(W * 0.5, top + FH * 0.06); g.lineTo(W * 0.74, top + FH * 0.2); g.closePath(); g.fill(); g.stroke();
        } else {
          g.fillStyle = '#ddd3c1'; g.fillRect(W * 0.27, top + FH * 0.15, W * 0.46, 6);
          g.fillStyle = 'rgba(70,52,30,.3)'; g.fillRect(W * 0.27, top + FH * 0.15 + 6, W * 0.46, 2);
        }
        g.fillStyle = '#d8cfbf'; g.fillRect(0, top + FH - 4, W, 4); // brâu între niveluri
      } else if (style === 'eclectic') {
        g.fillStyle = '#ebe3d3'; g.fillRect(W * 0.31, top + FH * 0.18, W * 0.38, FH * 0.64);
        glass(W * 0.34, top + FH * 0.24, W * 0.32, FH * 0.54);
        // arc segmentat + cheie
        g.fillStyle = '#ddd2bf'; g.beginPath(); g.ellipse(W * 0.5, top + FH * 0.2, W * 0.21, FH * 0.08, 0, Math.PI, 0); g.fill();
        g.fillStyle = '#cfc4af'; g.fillRect(W * 0.47, top + FH * 0.1, W * 0.06, FH * 0.1);
        if (f === 1) { // sugestie de balcon: placă + baluștri
          g.fillStyle = '#9d9282'; g.fillRect(W * 0.24, top + FH * 0.8, W * 0.52, 6);
          g.fillStyle = 'rgba(70, 58, 44, .75)';
          for (let x = W * 0.25; x < W * 0.75; x += 6) g.fillRect(x, top + FH * 0.68, 2, FH * 0.12);
          g.fillRect(W * 0.24, top + FH * 0.67, W * 0.52, 3);
        } else {
          sill(W * 0.34, top + FH * 0.78, W * 0.32);
          g.fillStyle = '#e4dac8'; g.fillRect(W * 0.38, top + FH * 0.84, W * 0.24, FH * 0.08); // panou decorativ
        }
        // brâu dublu între niveluri
        g.fillStyle = '#d3c8b4'; g.fillRect(0, top + FH - 7, W, 5);
        g.fillStyle = 'rgba(70, 52, 30, .3)'; g.fillRect(0, top + FH - 2, W, 2);
      } else {
        glass(W * 0.36, top + FH * 0.28, W * 0.28, FH * 0.5);
        sill(W * 0.36, top + FH * 0.78, W * 0.28);
        g.fillStyle = '#6f6b58'; g.fillRect(W * 0.25, top + FH * 0.28, W * 0.1, FH * 0.5); g.fillRect(W * 0.65, top + FH * 0.28, W * 0.1, FH * 0.5);
      }
    }
    // cornișă (pictată; există și o cornișă geometrică)
    g.fillStyle = '#c9bea9'; g.fillRect(0, 0, W, 10);
    g.fillStyle = 'rgba(70, 52, 30, .35)'; g.fillRect(0, 10, W, 2);
    if (style === 'neoclassic' || style === 'eclectic') {
      g.fillStyle = 'rgba(80, 62, 40, .3)';
      for (let x = 2; x < W; x += 8) g.fillRect(x, 13, 4, 5); // denticuli
    }
  }
  if (hatched) {
    // hașură discretă pentru clădirile estimate (perioadă = W/6, se repetă fără cusături)
    g.strokeStyle = 'rgba(110, 76, 27, 0.26)'; g.lineWidth = 3;
    const step = W / 6;
    for (let x = -H - step * 2; x < W + H; x += step) {
      g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  textureCache.set(key, tex);
  return tex;
}

// Pavaje procedurale (o singură dată, repetate): piatră cubică în arce și dale
function pavingTexture(kind, renderer) {
  const key = 'pave|' + kind;
  if (textureCache.has(key)) return textureCache.get(key);
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = N; cv.height = N;
  const g = cv.getContext('2d');
  const rand = rng(kind === 'cobble' ? 77 : 78);
  if (kind === 'cobble') {
    // piatră cubică (~12 cm) așezată în arce segmentate; rosturi închise
    g.fillStyle = '#6a6358'; g.fillRect(0, 0, N, N);
    const step = 16, arc = 128;
    for (let row = -2; row < N / step + 2; row++) {
      for (let x = 0; x < N; x += 15) {
        const t = ((x % arc) - arc / 2) / (arc / 2);
        const y = row * step + 12 * (1 - t * t);
        const v = 118 + Math.floor(rand() * 40);
        g.fillStyle = `rgb(${v + 14},${v + 7},${v - 6})`;
        for (const dy of [0, -N, N]) g.fillRect(x + 1, y + dy + 1, 13, 13);
      }
    }
  } else {
    // trotuar din dale de piatră (50 cm) cu rosturi
    g.fillStyle = '#b9b0a0'; g.fillRect(0, 0, N, N);
    const s = 64;
    for (let y = 0; y < N; y += s) {
      for (let x = 0; x < N; x += s) {
        const v = 200 + Math.floor(rand() * 26);
        g.fillStyle = `rgb(${v},${v - 6},${v - 18})`;
        g.fillRect(x + 2, y + 2, s - 3, s - 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  textureCache.set(key, tex);
  return tex;
}

// Gard de fier forjat al parcului: zăbrele cu alpha (un panou = 2,5 m)
function fenceTexture(renderer) {
  const key = 'fence';
  if (textureCache.has(key)) return textureCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 64);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 6, 128, 4);       // mână curentă
  g.fillRect(0, 54, 128, 4);      // bară de jos
  for (let x = 3; x < 128; x += 8) {
    g.fillRect(x, 8, 2, 50);       // zăbrele
    g.beginPath(); g.moveTo(x - 1.5, 8); g.lineTo(x + 1, 1); g.lineTo(x + 3.5, 8); g.fill(); // vârf de lance
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  textureCache.set(key, tex);
  return tex;
}

// Cer de după-amiază, cald, ușor sepia (fundal; nu costă un draw call)
function skyTexture() {
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 256;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#a9b3b4');
  gr.addColorStop(0.35, '#cfcdbd');
  gr.addColorStop(0.62, '#e8dcc0');
  gr.addColorStop(1, '#eadfc6');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ── Acoperișuri (în cadrul OBB al conturului) ────────────────────────────────
function obbPoint(o, a, b, y) { return [o.cx + o.ux * a + o.vx * b, y, o.cz + o.uz * a + o.vz * b]; }

function pitchedRoofHeight(roof, obb) {
  if (!obb) return 0;
  if (roof === 'hip' || roof === 'gable') return Math.min(obb.W * 0.38, 5.5);
  if (roof === 'mansard') return Math.min(2.6 + 1.2, obb.W * 0.45);
  return 0;
}

function addHipRoof(acc, o, y0, rh, color, L = o.L, W = o.W) {
  const hl = L / 2, hw = W / 2, y1 = y0 + rh;
  const A = obbPoint(o, -hl, -hw, y0), B = obbPoint(o, hl, -hw, y0), C = obbPoint(o, hl, hw, y0), D = obbPoint(o, -hl, hw, y0);
  const r = Math.max(0, hl - hw);
  const R1 = obbPoint(o, -r, 0, y1), R2 = obbPoint(o, r, 0, y1);
  acc.addQuad(A, B, R2, R1, color);
  acc.addQuad(C, D, R1, R2, color);
  acc.addTri(B, C, R2, color);
  acc.addTri(D, A, R1, color);
}
function addGableRoof(acc, o, y0, rh, color, wallColor) {
  const hl = o.L / 2, hw = o.W / 2, y1 = y0 + rh;
  const A = obbPoint(o, -hl, -hw, y0), B = obbPoint(o, hl, -hw, y0), C = obbPoint(o, hl, hw, y0), D = obbPoint(o, -hl, hw, y0);
  const R1 = obbPoint(o, -hl, 0, y1), R2 = obbPoint(o, hl, 0, y1);
  acc.addQuad(A, B, R2, R1, color);
  acc.addQuad(C, D, R1, R2, color);
  acc.addTri(B, C, R2, wallColor); // timpanele au culoarea zidului
  acc.addTri(D, A, R1, wallColor);
}
function addMansardRoof(acc, o, y0, rh, color) {
  const hl = o.L / 2, hw = o.W / 2;
  const inset = Math.min(o.W * 0.16, 1.6);
  const h1 = rh * 0.7;
  const P = (a, b, y) => obbPoint(o, a, b, y);
  const A = P(-hl, -hw, y0), B = P(hl, -hw, y0), C = P(hl, hw, y0), D = P(-hl, hw, y0);
  const a = P(-hl + inset, -hw + inset, y0 + h1), b = P(hl - inset, -hw + inset, y0 + h1);
  const c = P(hl - inset, hw - inset, y0 + h1), d = P(-hl + inset, hw - inset, y0 + h1);
  acc.addQuad(A, B, b, a, color);
  acc.addQuad(B, C, c, b, color);
  acc.addQuad(C, D, d, c, color);
  acc.addQuad(D, A, a, d, color);
  addHipRoof(acc, o, y0 + h1, rh - h1, color, o.L - inset * 2, o.W - inset * 2);
}
function addParapet(acc, pts, y0, color) {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    acc.addQuad([p.x, y0, p.z], [q.x, y0, q.z], [q.x, y0 + PARAPET_H, q.z], [p.x, y0 + PARAPET_H, p.z], color);
  }
}
function addDome(acc, o, base, r, drumH, color, drumColor) {
  const drum = new THREE.CylinderGeometry(r, r, drumH, 16, 1, false);
  drum.translate(o.cx, base + drumH / 2, o.cz);
  acc.addGeometry(drum, drumColor); drum.dispose();
  const dome = new THREE.SphereGeometry(r * 1.02, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.translate(o.cx, base + drumH, o.cz);
  acc.addGeometry(dome, color); dome.dispose();
  const lantern = new THREE.CylinderGeometry(r * 0.12, r * 0.16, 1.6, 8);
  lantern.translate(o.cx, base + drumH + r + 0.8, o.cz);
  acc.addGeometry(lantern, color); lantern.dispose();
}

// ── Detalii de volum: cornișe, coșuri, lucarne, copertine ───────────────────
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function ccw(pts) { return signedArea(pts) < 0 ? pts.slice().reverse() : pts; }
// normala exterioară a laturii p→q pentru un inel în sens trigonometric (x, -z)
function edgeOut(p, q) {
  const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
  return { x: -dz / l, z: dx / l, l };
}
// Inel decalat spre exterior cu d metri (îmbinări în colț limitate)
function offsetRing(ring, d) {
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = edgeOut(ring[(i - 1 + n) % n], ring[i]), b = edgeOut(ring[i], ring[(i + 1) % n]);
    let mx = a.x + b.x, mz = a.z + b.z;
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = d / Math.max(0.35, mx * b.x + mz * b.z);
    out.push({ x: ring[i].x + mx * k, z: ring[i].z + mz * k });
  }
  return out;
}
// Bandă orizontală în relief în jurul conturului (cornișă, brâu, coronament)
function addBand(acc, ring, y0, h, d, color) {
  const o = offsetRing(ring, d), n = ring.length, y1 = y0 + h;
  const under = color.clone().multiplyScalar(0.72);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const e = edgeOut(ring[i], ring[j]);
    if (e.l < 0.05) continue;
    const I0 = ring[i], I1 = ring[j], O0 = o[i], O1 = o[j];
    acc.addQuadN([O0.x, y0, O0.z], [O1.x, y0, O1.z], [O1.x, y1, O1.z], [O0.x, y1, O0.z], [e.x, 0, e.z], color);
    acc.addQuadN([I0.x, y1, I0.z], [I1.x, y1, I1.z], [O1.x, y1, O1.z], [O0.x, y1, O0.z], [0, 1, 0], color);
    acc.addQuadN([I0.x, y0, I0.z], [I1.x, y0, I1.z], [O1.x, y0, O1.z], [O0.x, y0, O0.z], [0, -1, 0], under);
  }
}
// Pereți cu UV în travei: număr întreg de travei pe fiecare latură
function buildWalls(pts, wallH, bayW) {
  const ring = ccw(pts), n = ring.length;
  const pos = [], nor = [], uv = [];
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    const e = edgeOut(p, q);
    if (e.l < 0.05) continue;
    // laturile foarte scurte primesc doar zid plin (marginea texturii = pilastru)
    const u1 = e.l < 1.6 ? 0.06 : Math.max(1, Math.round(e.l / bayW));
    const V = [[p.x, 0, p.z, 0, 0], [q.x, 0, q.z, u1, 0], [q.x, wallH, q.z, u1, 1], [p.x, wallH, p.z, 0, 1]];
    // (b - a) × (c - a) trebuie să privească spre exterior
    const order = (q.z - p.z) * e.x * -1 + (q.x - p.x) * e.z >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of order) {
      const v = V[k];
      pos.push(v[0], v[1], v[2]); nor.push(e.x, 0, e.z); uv.push(v[3], v[4]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}
// Capac plat (terasă) la înălțimea y
function addCap(acc, pts, y, color) {
  const ring = ccw(pts);
  const contour = ring.map(p => new THREE.Vector2(p.x, -p.z));
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { return; }
  for (const t of tris) {
    const a = ring[t[0]], b = ring[t[1]], c = ring[t[2]];
    acc.addTri([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], color);
  }
}
// Cutie orientată după OBB (coș, lucarnă), bază la y0
const _m4 = new THREE.Matrix4(), _bx = new THREE.Vector3(), _by = new THREE.Vector3(0, 1, 0), _bz = new THREE.Vector3();
function boxOnObb(acc, o, a, b, y0, sx, sy, sz, color) {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  geo.translate(0, sy / 2, 0);
  _bx.set(o.ux, 0, o.uz); _bz.set(o.vx, 0, o.vz);
  _m4.makeBasis(_bx, _by, _bz);
  const p = obbPoint(o, a, b, y0);
  _m4.setPosition(p[0], p[1], p[2]);
  geo.applyMatrix4(_m4);
  acc.addGeometry(geo, color);
  geo.dispose();
}
// Înălțimea suprafeței acoperișului într-un punct (a, b) din cadrul OBB
function roofHeightAt(roof, o, y0, rh, a, b) {
  const hl = o.L / 2, hw = o.W / 2;
  if (roof === 'gable') return y0 + rh * Math.max(0, 1 - Math.abs(b) / hw);
  if (roof === 'mansard') return y0 + rh * 0.86;
  return y0 + rh * Math.max(0, Math.min(1 - Math.abs(b) / hw, (hl - Math.abs(a)) / hw));
}
const CHIMNEY_COLORS = [0xb7a58b, 0x8e5440, 0xa89a86];
function addChimneys(acc, b, o, y0, rh, roof, colorOverride) {
  if (!o || o.W < 4 || rh <= 0) return;
  const rand = rng(hashStr(b.id || 'x'));
  const count = o.L > 22 ? 3 : (o.L > 11 ? 2 : 1);
  const col = colorOverride || new THREE.Color(CHIMNEY_COLORS[Math.floor(rand() * CHIMNEY_COLORS.length)]);
  const capCol = col.clone().multiplyScalar(0.7);
  for (let k = 0; k < count; k++) {
    const a = ((k + 0.5) / count - 0.5) * o.L * 0.72 + (rand() - 0.5) * 1.5;
    const bb = (rand() < 0.5 ? -1 : 1) * o.W * (0.12 + rand() * 0.14);
    const h = roofHeightAt(roof, o, y0, rh, a, bb);
    const sx = 0.55 + rand() * 0.3, sz = 0.55 + rand() * 0.2, top = 0.9 + rand() * 0.6;
    boxOnObb(acc, o, a, bb, h - 0.8, sx, top + 0.8, sz, col);
    boxOnObb(acc, o, a, bb, h + top, sx + 0.18, 0.14, sz + 0.18, capCol);
  }
}
// Lucarne pe panta abruptă a mansardei, pe laturile lungi
function addDormers(acc, o, y0, rh, inset, wallColor, roofColor) {
  const hl = o.L / 2, hw = o.W / 2, h1 = rh * 0.7;
  const n = Math.floor((o.L - inset * 2 - 1) / 4.2);
  if (n < 1) return;
  const frame = wallColor.clone().lerp(new THREE.Color(0xffffff), 0.35);
  const dark = new THREE.Color(0x2c3236);
  const sz = inset * 0.75 + 0.3;
  for (const side of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      const a = -hl + inset + 0.5 + (k + 0.5) * ((o.L - inset * 2 - 1) / n);
      const bc = side * (hw - inset * 0.22 - sz / 2);
      const yb = y0 + h1 * 0.12, hgt = h1 * 0.78;
      boxOnObb(acc, o, a, bc, yb, 1.25, hgt, sz, frame);
      boxOnObb(acc, o, a, bc - side * 0.05, yb + hgt, 1.45, 0.16, sz + 0.2, roofColor);
      // fereastra lucarnei (spre exterior)
      const bf = side * (hw - inset * 0.22) + side * 0.02;
      const n3 = [o.vx * side, 0, o.vz * side];
      acc.addQuadN(obbPoint(o, a - 0.36, bf, yb + 0.2), obbPoint(o, a + 0.36, bf, yb + 0.2),
        obbPoint(o, a + 0.36, bf, yb + hgt - 0.18), obbPoint(o, a - 0.36, bf, yb + hgt - 0.18), n3, dark);
    }
  }
}
// Copertine de prăvălie (în dungi) pe laturile dinspre stradă ale parterului
const AWNING_COLORS = [0x8c3b2e, 0x3f5e45, 0xa8772f, 0x5b4a6b, 0x7a2f2f];
function addAwnings(acc, b, ring, edges, groundH) {
  const rand = rng(hashStr(b.id || 'a') ^ 0x5bd1);
  const c1 = new THREE.Color(AWNING_COLORS[hashStr(b.id || 'a') % AWNING_COLORS.length]);
  const c2 = new THREE.Color(0xe8dcc0);
  const yTop = Math.min(groundH * 0.86, 4.2), drop = 0.55, depth = 1.15;
  for (const i of edges) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const e = edgeOut(p, q);
    const nb = Math.max(1, Math.round(e.l / BAY_W));
    const tx = (q.x - p.x) / e.l, tz = (q.z - p.z) / e.l;
    for (let k = 0; k < nb; k++) {
      if (rand() < 0.22) continue;
      const mid = (k + 0.5) * (e.l / nb), half = (e.l / nb) * 0.39;
      const strips = 6;
      for (let s = 0; s < strips; s++) {
        const s0 = mid - half + (2 * half * s) / strips, s1 = mid - half + (2 * half * (s + 1)) / strips;
        const col = s % 2 ? c2 : c1;
        const A = [p.x + tx * s0 + e.x * 0.05, yTop, p.z + tz * s0 + e.z * 0.05];
        const B = [p.x + tx * s1 + e.x * 0.05, yTop, p.z + tz * s1 + e.z * 0.05];
        const C = [B[0] + e.x * depth, yTop - drop, B[2] + e.z * depth];
        const D = [A[0] + e.x * depth, yTop - drop, A[2] + e.z * depth];
        const nUp = [e.x * 0.43, 0.9, e.z * 0.43];
        acc.addQuadN(A, B, C, D, nUp, col);
        acc.addQuadN(D, C, [C[0], C[1] - 0.28, C[2]], [D[0], D[1] - 0.28, D[2]], [e.x, 0, e.z], col); // volan
      }
    }
  }
}

// ── Decor (nedocumentat): felinare, bănci, gard, trecători, trăsuri ─────────
// Totul e procedural și determinist; InstancedMesh pentru elementele repetate.
let BUILDING_RINGS = [];   // { ring, minX, maxX, minZ, maxZ } pentru verificări de coliziune
const decor = { furniture: null, people: null };

function prepareBuildingRings(buildings) {
  BUILDING_RINGS = (buildings || []).filter(b => b && Array.isArray(b.footprint)).map(b => {
    const ring = ringLocal(b.footprint);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    return { ring, minX, maxX, minZ, maxZ };
  }).filter(r => r.ring.length >= 3);
}
function insideBuilding(x, z, margin) {
  for (const r of BUILDING_RINGS) {
    if (x < r.minX - margin || x > r.maxX + margin || z < r.minZ - margin || z > r.maxZ + margin) continue;
    if (pointInPoly(x, z, r.ring)) return true;
    if (margin > 0) for (let i = 0; i < r.ring.length; i++) if (distToSegment(x, z, r.ring[i], r.ring[(i + 1) % r.ring.length]) < margin) return true;
  }
  return false;
}

// Geometrie îmbinată cu culori pe vârf, din piese simple (local, y în sus)
function mergedParts(parts) {
  const acc = new GeoAccumulator();
  for (const [geo, hex] of parts) { acc.addGeometry(geo, new THREE.Color(hex)); geo.dispose(); }
  return acc.build();
}
const at = (geo, x, y, z) => { geo.translate(x, y, z); return geo; };
const IRON = 0x26282a, GLASS = 0xf3e3b6, WOOD = 0x6b4a2e, STONE = 0xcdc3ae;

function lampGeometry() {
  return mergedParts([
    [at(new THREE.CylinderGeometry(0.2, 0.27, 0.55, 8), 0, 0.275, 0), IRON],
    [at(new THREE.CylinderGeometry(0.055, 0.09, 3.4, 6), 0, 2.25, 0), IRON],
    [at(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 8), 0, 3.98, 0), IRON],
    [at(new THREE.CylinderGeometry(0.21, 0.13, 0.5, 6), 0, 4.3, 0), GLASS],
    [at(new THREE.ConeGeometry(0.31, 0.3, 6), 0, 4.7, 0), IRON],
    [at(new THREE.SphereGeometry(0.06, 6, 4), 0, 4.89, 0), IRON],
  ]);
}
function benchGeometry() { // privește spre +z
  return mergedParts([
    [at(new THREE.BoxGeometry(1.7, 0.06, 0.42), 0, 0.44, 0), WOOD],
    [at(new THREE.BoxGeometry(1.7, 0.3, 0.05), 0, 0.72, -0.2), WOOD],
    [at(new THREE.BoxGeometry(0.06, 0.44, 0.44), -0.74, 0.22, 0), IRON],
    [at(new THREE.BoxGeometry(0.06, 0.44, 0.44), 0.74, 0.22, 0), IRON],
  ]);
}
function instanced(geo, mat, items, castShadow) {
  if (!items.length) { geo.dispose(); return null; }
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  items.forEach((it, i) => {
    p.set(it.x, it.y || 0, it.z); q.setFromAxisAngle(up, it.rot || 0); s.setScalar(it.s || 1);
    m.compose(p, q, s); im.setMatrixAt(i, m);
    if (it.color !== undefined) im.setColorAt(i, new THREE.Color(it.color));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = !!castShadow; im.receiveShadow = false;
  im.computeBoundingSphere();
  return im;
}
// rotația (în jurul lui y) care duce +z local pe direcția (dx, dz)
const faceRot = (dx, dz) => Math.atan2(dx, dz);

// Felinare pe trotuare (~27 m, alternativ pe o parte și pe alta) + copaci pe Domnească
function planStreetItems(radius) {
  const lamps = [], trees = [], catenary = [];
  const lim = radius + 40;
  for (const s of STREETS) {
    if (s.catenary) {
      // felinare suspendate pe cablu deasupra axului (Wehrli 1936), la circa 24 m
      for (let d = 12; d < s.len - 6; d += 24) {
        const a = alongPoly(s.pts, d);
        if (Math.hypot(a.x, a.z) > lim || onOtherRoad(a.x, a.z, s, 1)) continue;
        catenary.push({ x: a.x, z: a.z, y: ROAD_Y, rot: faceRot(a.dx, a.dz), w: s.w });
      }
      continue;
    }
    let side = 1;
    for (let d = 9; d < s.len - 4; d += 27) {
      const a = alongPoly(s.pts, d);
      side = -side;
      const off = s.w / 2 + 0.45;
      const x = a.x - a.dz * side * off, z = a.z + a.dx * side * off;
      if (Math.hypot(x, z) > lim || onOtherRoad(x, z, s, 1.2) || insideBuilding(x, z, 0.4)) continue;
      lamps.push({ x, z, y: WALK_Y });
    }
  }
  const rand = rng(1931);
  for (const s of STREETS.filter(st => st.shops)) {
    for (const side of [-1, 1]) {
      for (let d = 6; d < s.len - 4; d += 9.5) {
        if (rand() < 0.42) continue;
        const a = alongPoly(s.pts, d), off = s.w / 2 + 1.35;
        const x = a.x - a.dz * side * off, z = a.z + a.dx * side * off;
        if (Math.hypot(x, z) > lim || onOtherRoad(x, z, s, 2.5) || insideBuilding(x, z, 1.6)) continue;
        if (lamps.some(l => Math.hypot(l.x - x, l.z - z) < 3)) continue;
        trees.push({ x, z, street: true });
      }
    }
  }
  return { lamps, trees, catenary };
}

function buildDecor(data, radius, streetLamps, catenaryItems) {
  const furniture = new THREE.Group(); furniture.name = 'decor-mobilier';
  const people = new THREE.Group(); people.name = 'decor-trecatori';
  const park = data.park || {};
  const poly = Array.isArray(park.polygon) ? ringLocal(park.polygon) : [];
  const paths = (park.paths || []).map(p => ({ pts: ringLocalOpen(p.coords), w: Number(p.width_m) || 3 })).filter(p => p.pts.length >= 2);
  const mons = (data.monuments || []).filter(m => isFinite(m.lon) && isFinite(m.lat)).map(m => toLocal([m.lon, m.lat]));
  const rand = rng(1932);

  // ── Bănci și felinare pe aleile parcului
  const benches = [], lamps = streetLamps.slice();
  const nearPath = (x, z, self, m) => paths.some(p => p !== self && distToPoly(x, z, p.pts) < p.w / 2 + m);
  for (const p of paths) {
    const len = polyLen(p.pts);
    let side = 1, k = 0;
    for (let d = 5 + rand() * 4; d < len - 3; d += 17 + rand() * 6, k++) {
      const a = alongPoly(p.pts, d);
      side = -side;
      const off = p.w / 2 + 0.7;
      const x = a.x - a.dz * side * off, z = a.z + a.dx * side * off;
      if (poly.length >= 3 && (!pointInPoly(x, z, poly) || distToPoly(x, z, poly.concat([poly[0]])) < 2)) continue;
      if (nearPath(x, z, p, 0.5) || mons.some(m => Math.hypot(m.x - x, m.z - z) < 6)) continue;
      if (k % 2 === 0) {
        if (benches.some(b => Math.hypot(b.x - x, b.z - z) < 5)) continue;
        // banca privește spre alee
        benches.push({ x, z, y: 0.12, rot: faceRot(a.dz * side, -a.dx * side) });
      } else {
        if (lamps.some(l => Math.hypot(l.x - x, l.z - z) < 8)) continue;
        lamps.push({ x, z, y: 0.12, s: 0.85 });
      }
    }
  }
  const lampMesh = instanced(lampGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }), lamps, true);
  const benchMesh = instanced(benchGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), benches, false);
  if (lampMesh) furniture.add(lampMesh);
  if (benchMesh) furniture.add(benchMesh);

  // ── Felinare suspendate pe cablu deasupra axului Domneștii (Wehrli 1936): stâlpi
  // subțiri lângă fațade, cablu cu săgeată, lampă cu abajur la mijloc
  if (Array.isArray(catenaryItems) && catenaryItems.length) {
    const half = catenaryItems[0].w / 2 + SIDEWALK_W - 0.45, H = 7.6, sag = 0.6, yl = H - 0.25 - sag;
    const parts = [];
    for (const sx of [-1, 1]) {
      parts.push([at(new THREE.CylinderGeometry(0.06, 0.1, H, 6), sx * half, H / 2, 0), IRON]);
      parts.push([rod(sx * half, H - 0.25, 0, 0, yl, 0, 0.022), IRON]);
    }
    parts.push([at(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 4), 0, yl - 0.22, 0), IRON]);
    parts.push([at(new THREE.ConeGeometry(0.42, 0.22, 10, 1, true), 0, yl - 0.5, 0), IRON]);
    parts.push([at(new THREE.SphereGeometry(0.15, 8, 6), 0, yl - 0.66, 0), GLASS]);
    const cm = instanced(mergedParts(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide }),
      catenaryItems.map(c => ({ x: c.x, z: c.z, y: c.y, rot: c.rot })), true);
    if (cm) furniture.add(cm);
  }

  // ── Terase: mese rotunde cu scaune (decor; poziția terasei e din fotografia aeriană)
  const tables = [];
  for (const t of (Array.isArray(data.terraces) ? data.terraces : [])) {
    const tp = t && Array.isArray(t.polygon) ? ringLocal(t.polygon) : [];
    if (tp.length < 3) continue;
    const want = Math.min(60, Math.max(1, Number(t.tables) || 10));
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of tp) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    let cnt = 0;
    for (let z = minZ + 1.3; z < maxZ - 0.8 && cnt < want; z += 2.5) {
      for (let x = minX + 1.3 + ((Math.round(z) % 2) ? 1.2 : 0); x < maxX - 0.8 && cnt < want; x += 2.6) {
        if (!pointInPoly(x, z, tp) || distToPoly(x, z, tp.concat([tp[0]])) < 0.9) continue;
        tables.push({ x, z, y: 0.12, rot: rand() * 6.28 }); cnt++;
      }
    }
  }
  if (tables.length) {
    const tparts = [
      [at(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 12), 0, 0.74, 0), 0xe9e4d6],
      [at(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 5), 0, 0.36, 0), IRON],
      [at(new THREE.CylinderGeometry(0.22, 0.25, 0.03, 8), 0, 0.015, 0), IRON],
    ];
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3, cx = Math.sin(a) * 0.78, cz = Math.cos(a) * 0.78;
      const seat = new THREE.BoxGeometry(0.4, 0.04, 0.4); seat.rotateY(a); seat.translate(cx, 0.46, cz);
      const back = new THREE.BoxGeometry(0.4, 0.42, 0.04); back.rotateY(a); back.translate(Math.sin(a) * 0.98, 0.68, Math.cos(a) * 0.98);
      const leg = new THREE.CylinderGeometry(0.03, 0.03, 0.46, 4); leg.translate(cx, 0.23, cz);
      tparts.push([seat, WOOD], [back, WOOD], [leg, IRON]);
    }
    const tm = instanced(mergedParts(tparts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), tables, false);
    if (tm) furniture.add(tm);
  }

  // ── Gardul parcului: soclu de piatră, stâlpi, zăbrele (textură cu alpha), goluri la intrări
  if (poly.length >= 3) {
    const ring = offsetRing(ccw(poly), -0.5);
    const n = ring.length;
    const cum = [0];
    for (let i = 0; i < n; i++) cum.push(cum[i] + Math.hypot(ring[(i + 1) % n].x - ring[i].x, ring[(i + 1) % n].z - ring[i].z));
    const per = cum[n];
    const gaps = [];
    for (const p of paths) {
      for (const e of [p.pts[0], p.pts[p.pts.length - 1]]) {
        let best = null;
        for (let i = 0; i < n; i++) {
          const a = ring[i], b = ring[(i + 1) % n];
          const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((e.x - a.x) * dx + (e.z - a.z) * dz) / l2));
          const d = Math.hypot(a.x + dx * t - e.x, a.z + dz * t - e.z);
          if (!best || d < best.d) best = { d, s: cum[i] + t * Math.sqrt(l2) };
        }
        if (best && best.d < 6) gaps.push({ s: best.s, h: p.w / 2 + 1.0 });
      }
    }
    // golurile care se suprapun devin o singură intrare (stâlpi doar la capete)
    const iv = gaps.map(g => [g.s - g.h, g.s + g.h]).sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const g of iv) {
      const last = merged[merged.length - 1];
      if (last && g[0] <= last[1] + 1.5) last[1] = Math.max(last[1], g[1]); else merged.push(g.slice());
    }
    if (merged.length > 1) { const f = merged[0], l = merged[merged.length - 1]; if (l[1] - per >= f[0] - 1.5) { f[0] = Math.min(f[0], l[0] - per); merged.pop(); } }
    const inGap = (s) => merged.some(([a, b]) => (s > a && s < b) || (s + per > a && s + per < b) || (s - per > a && s - per < b));
    const stoneAcc = new GeoAccumulator();
    const stone = new THREE.Color(STONE), iron = new THREE.Color(IRON);
    const fpos = [], fnor = [], fuv = [];
    const PANEL = 2.5, Y0 = 0.42, Y1 = 1.45;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      const l = cum[i + 1] - cum[i];
      if (l < 0.3) continue;
      const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
      const cnt = Math.max(1, Math.round(l / PANEL));
      for (let k = 0; k < cnt; k++) {
        const t0 = (k / cnt) * l, t1 = ((k + 1) / cnt) * l;
        if (inGap(cum[i] + (t0 + t1) / 2)) continue;
        const p0 = { x: a.x + dx * t0, z: a.z + dz * t0 }, p1 = { x: a.x + dx * t1, z: a.z + dz * t1 };
        // soclu
        const mid = { x: (p0.x + p1.x) / 2, z: (p0.z + p1.z) / 2 };
        const plinth = new THREE.BoxGeometry(t1 - t0 + 0.02, 0.42, 0.32);
        plinth.rotateY(Math.atan2(-dz, dx)); plinth.translate(mid.x, 0.21 + 0.1, mid.z);
        stoneAcc.addGeometry(plinth, stone); plinth.dispose();
        const post = new THREE.BoxGeometry(0.12, 1.25, 0.12);
        post.translate(p0.x, 0.1 + 0.42 + 0.62, p0.z);
        stoneAcc.addGeometry(post, iron); post.dispose();
        // panou de zăbrele
        const u = (t1 - t0) / PANEL;
        const V = [[p0.x, Y0, p0.z, 0, 0], [p1.x, Y0, p1.z, u, 0], [p1.x, Y1, p1.z, u, 1], [p0.x, Y1, p0.z, 0, 1]];
        for (const j of [0, 1, 2, 0, 2, 3]) { const v = V[j]; fpos.push(v[0], v[1], v[2]); fnor.push(-dz, 0, dx); fuv.push(v[3], v[4]); }
      }
    }
    // stâlpi de piatră la intrări
    for (const g of merged) {
      for (const end of g) {
        let s = ((end % per) + per) % per;
        let i = 0; while (i < n - 1 && cum[i + 1] < s) i++;
        const a = ring[i], b = ring[(i + 1) % n], l = cum[i + 1] - cum[i] || 1, t = (s - cum[i]) / l;
        const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        const pier = new THREE.BoxGeometry(0.5, 1.75, 0.5); pier.translate(x, 0.1 + 0.875, z);
        stoneAcc.addGeometry(pier, stone); pier.dispose();
        const cap = new THREE.BoxGeometry(0.64, 0.12, 0.64); cap.translate(x, 0.1 + 1.81, z);
        stoneAcc.addGeometry(cap, stone.clone().multiplyScalar(0.9)); cap.dispose();
      }
    }
    const sg = stoneAcc.build();
    if (sg) {
      const m = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
      m.castShadow = true; m.receiveShadow = true;
      furniture.add(m);
    }
    if (fpos.length) {
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
      fg.setAttribute('normal', new THREE.Float32BufferAttribute(fnor, 3));
      fg.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
      fg.computeBoundingSphere();
      const fm = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({
        map: fenceTexture(renderer), color: IRON, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3,
      }));
      furniture.add(fm);
    }
  }

  // ── Trecători: siluete low-poly pe trotuare și pe alei
  const walkers = [];
  const COATS = [0x2b2b2e, 0x3a3f4b, 0x4a3b2e, 0x5b5348, 0x1f2326, 0x6b5a45, 0x30343a, 0x8a7f6e, 0x5e2f2a, 0x46503f];
  const weights = STREETS.map(s => s.len * (s.shops ? 3 : 1));
  const wsum = weights.reduce((a, b) => a + b, 0) || 1;
  const lim = radius + 30;
  let tries = 0;
  while (walkers.length < 46 && tries++ < 900 && STREETS.length) {
    let r = rand() * wsum, si = 0;
    while (si < STREETS.length - 1 && r > weights[si]) { r -= weights[si]; si++; }
    const s = STREETS[si];
    const a = alongPoly(s.pts, rand() * s.len);
    const side = rand() < 0.5 ? -1 : 1, off = s.w / 2 + 0.75 + rand() * (SIDEWALK_W - 1.2);
    const x = a.x - a.dz * side * off, z = a.z + a.dx * side * off;
    if (Math.hypot(x, z) > lim || onOtherRoad(x, z, s, 0.3) || insideBuilding(x, z, 0.4)) continue;
    if (walkers.some(w => Math.hypot(w.x - x, w.z - z) < 1.2)) continue;
    const dir = rand() < 0.5 ? 1 : -1;
    walkers.push({ x, z, y: WALK_Y, rot: faceRot(a.dx * dir, a.dz * dir), s: 0.93 + rand() * 0.12, color: COATS[Math.floor(rand() * COATS.length)] });
  }
  tries = 0;
  let inPark = 0;
  while (inPark < 16 && tries++ < 400 && paths.length) {
    const p = paths[Math.floor(rand() * paths.length)];
    const a = alongPoly(p.pts, rand() * polyLen(p.pts));
    const off = (rand() - 0.5) * p.w * 0.6;
    const x = a.x - a.dz * off, z = a.z + a.dx * off;
    if (mons.some(m => Math.hypot(m.x - x, m.z - z) < 3.5) || walkers.some(w => Math.hypot(w.x - x, w.z - z) < 1.5)) continue;
    const dir = rand() < 0.5 ? 1 : -1;
    walkers.push({ x, z, y: 0.16, rot: faceRot(a.dx * dir, a.dz * dir), s: 0.9 + rand() * 0.14, color: COATS[Math.floor(rand() * COATS.length)] });
    inPark++;
  }
  const clothes = mergedParts([
    [at(new THREE.CylinderGeometry(0.16, 0.25, 1.05, 6), 0, 0.53, 0), 0xffffff],
    [at(new THREE.CylinderGeometry(0.2, 0.16, 0.48, 6), 0, 1.29, 0), 0xffffff],
    [at(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 8), 0, 1.76, 0), 0x2a2622],
    [at(new THREE.CylinderGeometry(0.095, 0.105, 0.11, 8), 0, 1.82, 0), 0x2a2622],
  ]);
  const heads = mergedParts([[at(new THREE.SphereGeometry(0.11, 6, 4), 0, 1.65, 0), 0xd8b08a]]);
  const pm = instanced(clothes, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), walkers, false);
  const hm = instanced(heads, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), walkers.map(w => ({ ...w, color: undefined })), false);
  if (pm) people.add(pm);
  if (hm) people.add(hm);

  // ── Trăsuri (birje) și un automobil pe Domnească
  const veh = new GeoAccumulator();
  const main = STREETS.find(s => s.shops) || STREETS[0];
  const placeVehicle = (s, frac, dir, kind) => {
    if (!s) return;
    const a = alongPoly(s.pts, s.len * frac);
    const hx = a.dx * dir, hz = a.dz * dir, off = s.w / 4;
    const x = a.x - hz * off, z = a.z + hx * off; // banda din dreapta
    if (Math.hypot(x, z) > lim || insideBuilding(x, z, 1)) return;
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(-hz, hx)).setPosition(x, ROAD_Y, z);
    for (const [geo, hex] of (kind === 'car' ? carParts() : carriageParts())) {
      geo.applyMatrix4(m); veh.addGeometry(geo, new THREE.Color(hex)); geo.dispose();
    }
  };
  placeVehicle(main, 0.36, 1, 'carriage');
  placeVehicle(main, 0.5, -1, 'carriage');
  placeVehicle(main, 0.58, 1, 'car');
  placeVehicle(main, 0.7, -1, 'carriage');
  const vg = veh.build();
  if (vg) {
    const vm = new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 }));
    vm.castShadow = true;
    people.add(vm);
  }
  scene.add(furniture, people);
  decor.furniture = furniture; decor.people = people;
}

// Piese în coordonate locale: +x = înainte, y în sus
function wheel(r, x, z, hex) {
  const g = new THREE.CylinderGeometry(r, r, 0.08, 12);
  g.rotateX(Math.PI / 2); g.translate(x, r, z);
  return [g, hex];
}
function carriageParts() {
  const B = 0x1d1b19, W = 0x3a2a1e, H = 0x5a3b26;
  const hood = new THREE.CylinderGeometry(0.62, 0.62, 1.25, 8, 1, false, 0, Math.PI);
  hood.rotateX(Math.PI / 2); hood.rotateZ(Math.PI / 2); hood.rotateY(Math.PI / 2);
  const neck = new THREE.BoxGeometry(0.32, 0.72, 0.28); neck.rotateZ(-0.6);
  return [
    [at(new THREE.BoxGeometry(1.7, 0.7, 1.2), -0.4, 1.05, 0), B],
    [at(hood, -0.95, 1.4, 0), 0x2a2622],
    [at(new THREE.BoxGeometry(0.5, 0.45, 1.0), 0.62, 1.32, 0), B],
    [at(new THREE.CylinderGeometry(0.17, 0.22, 0.6, 6), 0.62, 1.85, 0), 0x2b2b2e],
    [at(new THREE.SphereGeometry(0.11, 6, 4), 0.62, 2.25, 0), 0xd8b08a],
    [at(new THREE.CylinderGeometry(0.1, 0.11, 0.14, 8), 0.62, 2.38, 0), 0x1a1a1a],
    wheel(0.55, -0.9, 0.68, W), wheel(0.55, -0.9, -0.68, W), wheel(0.42, 0.4, 0.68, W), wheel(0.42, 0.4, -0.68, W),
    [at(new THREE.BoxGeometry(1.9, 0.05, 0.05), 1.5, 0.95, 0.36), W],
    [at(new THREE.BoxGeometry(1.9, 0.05, 0.05), 1.5, 0.95, -0.36), W],
    [at(new THREE.BoxGeometry(1.5, 0.6, 0.5), 1.95, 1.35, 0), H],
    [at(new THREE.BoxGeometry(0.12, 1.05, 0.12), 1.4, 0.52, 0.16), H],
    [at(new THREE.BoxGeometry(0.12, 1.05, 0.12), 1.4, 0.52, -0.16), H],
    [at(new THREE.BoxGeometry(0.12, 1.05, 0.12), 2.5, 0.52, 0.16), H],
    [at(new THREE.BoxGeometry(0.12, 1.05, 0.12), 2.5, 0.52, -0.16), H],
    [at(neck, 2.8, 1.8, 0), H],
    [at(new THREE.BoxGeometry(0.55, 0.24, 0.24), 3.08, 2.06, 0), H],
    [at(new THREE.BoxGeometry(0.08, 0.5, 0.08), 1.18, 1.15, 0), 0x2a1c12],
  ];
}
function carParts() {
  const C = 0x22302a, G = 0x3c4448, K = 0x151515;
  return [
    [at(new THREE.BoxGeometry(4.0, 0.5, 1.6), 0, 0.72, 0), C],
    [at(new THREE.BoxGeometry(2.0, 0.42, 1.5), -0.45, 1.2, 0), C],
    [at(new THREE.BoxGeometry(2.02, 0.36, 1.52), -0.45, 1.58, 0), G],
    [at(new THREE.BoxGeometry(2.06, 0.1, 1.56), -0.45, 1.8, 0), C],
    [at(new THREE.BoxGeometry(1.4, 0.42, 1.1), 1.3, 1.1, 0), C],
    [at(new THREE.BoxGeometry(0.08, 0.55, 0.8), 2.02, 1.0, 0), 0x9a9a92],
    [at(new THREE.SphereGeometry(0.11, 8, 6), 2.05, 1.18, 0.6), 0xe8e2cc],
    [at(new THREE.SphereGeometry(0.11, 8, 6), 2.05, 1.18, -0.6), 0xe8e2cc],
    [at(new THREE.BoxGeometry(0.9, 0.12, 0.34), 1.3, 0.82, 0.82), C],
    [at(new THREE.BoxGeometry(0.9, 0.12, 0.34), 1.3, 0.82, -0.82), C],
    [at(new THREE.BoxGeometry(0.9, 0.12, 0.34), -1.3, 0.82, 0.82), C],
    [at(new THREE.BoxGeometry(0.9, 0.12, 0.34), -1.3, 0.82, -0.82), C],
    wheel(0.38, 1.3, 0.78, K), wheel(0.38, 1.3, -0.78, K), wheel(0.38, -1.3, 0.78, K), wheel(0.38, -1.3, -0.78, K),
  ];
}

// ── Modele-erou: îmbinare a mesh-urilor cu același material (mai puține draw calls)
function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.visible || !o.geometry) return;
    if (o.morphTargetInfluences) return;
    const k = o.material.uuid + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '|' + o.renderOrder;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(o);
  });
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const withUv = list.every(o => o.geometry.attributes.uv);
    const withCol = list.every(o => o.geometry.attributes.color && o.geometry.attributes.color.itemSize === 3);
    const P = [], N = [], U = [], C = [];
    for (const o of list) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      m.multiplyMatrices(inv, o.matrixWorld);
      nm.getNormalMatrix(m);
      const flip = m.determinant() < 0;
      const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ca = g.attributes.color;
      for (let i = 0; i < pa.count; i += 3) {
        const order = flip ? [i, i + 2, i + 1] : [i, i + 1, i + 2];
        for (const j of order) {
          v.fromBufferAttribute(pa, j).applyMatrix4(m); P.push(v.x, v.y, v.z);
          v.fromBufferAttribute(na, j).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
          if (withUv) U.push(ua.getX(j), ua.getY(j));
          if (withCol) C.push(ca.getX(j), ca.getY(j), ca.getZ(j));
        }
      }
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    if (withUv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    if (withCol) geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.computeBoundingSphere();
    const first = list[0];
    const merged = new THREE.Mesh(geo, first.material);
    merged.castShadow = first.castShadow; merged.receiveShadow = first.receiveShadow; merged.renderOrder = first.renderOrder;
    root.add(merged);
    const geos = new Set();
    for (const o of list) { geos.add(o.geometry); o.parent.remove(o); }
    const stillUsed = new Set();
    root.traverse(o => { if (o.geometry) stillUsed.add(o.geometry); });
    for (const g of geos) if (!stillUsed.has(g)) g.dispose();
  }
  return root;
}

// ── Stare globală ────────────────────────────────────────────────────────────
let renderer, scene, camera, controls, sun;
let rafId = 0, needsRender = true, disposed = false;
const pickables = [];            // obiecte pentru raycast
const roofRanges = [];           // { start, end, info, target } pentru acoperișurile îmbinate
let roofMesh = null;
let hovered = null, selected = null;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let sceneData = null;
let INITIAL_VIEW = { pos: new THREE.Vector3(150, 130, 190), target: new THREE.Vector3(0, 0, 0) };
let maxTargetR = 260;

const canvasWrap = document.getElementById('g1930-canvas');
const statusEl = document.getElementById('g1930-status');

function setStatus(text, isError) {
  if (!statusEl) return;
  if (!text) { statusEl.hidden = true; statusEl.removeAttribute('data-i18n'); return; }
  statusEl.removeAttribute('data-i18n');
  statusEl.hidden = false;
  statusEl.textContent = text;
  statusEl.classList.toggle('is-error', !!isError);
}

function initRenderer() {
  const rect = canvasWrap.getBoundingClientRect();
  const w = Math.max(rect.width, 300), h = Math.max(rect.height, 300);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  canvasWrap.innerHTML = '';
  canvasWrap.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(COLORS.horizon, 420, 1150);

  camera = new THREE.PerspectiveCamera(40, w / h, 1.5, 2500);
  camera.position.copy(INITIAL_VIEW.pos);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;   // deplasare pe planul solului
  controls.maxPolarAngle = Math.PI * 0.44; // nu coborâm sub caldarâm
  controls.minDistance = 18;
  controls.maxDistance = 650;
  controls.target.copy(INITIAL_VIEW.target);
  controls.addEventListener('change', () => {
    const t = controls.target;
    const r = Math.hypot(t.x, t.z);
    if (r > maxTargetR) { t.x *= maxTargetR / r; t.z *= maxTargetR / r; }
    t.y = Math.max(0, Math.min(40, t.y));
    needsRender = true;
  });

  const hemi = new THREE.HemisphereLight(0xfff4dc, 0x8a7a5c, 0.9);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff0d4, 1.9);
  sun.position.set(-140, 220, 170); // soare dinspre sud-vest, după-amiază
  sun.castShadow = true;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.4;
  scene.add(sun);
  scene.add(sun.target);

  window.addEventListener('resize', onResize, { passive: true });
}

function configureShadowArea(radius) {
  const d = radius + 50;
  const cam = sun.shadow.camera;
  cam.left = -d; cam.right = d; cam.top = d; cam.bottom = -d;
  cam.near = 10; cam.far = 700;
  cam.updateProjectionMatrix();
}

function onResize() {
  if (!renderer) return;
  const rect = canvasWrap.getBoundingClientRect();
  const w = Math.max(rect.width, 300), h = Math.max(rect.height, 300);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  needsRender = true;
}

function loop() {
  if (disposed) return;
  rafId = requestAnimationFrame(loop);
  if (document.hidden) return;
  const moved = controls.update();
  if (moved || needsRender) {
    renderer.render(scene, camera);
    needsRender = false;
  }
}

// ── Construirea scenei ───────────────────────────────────────────────────────
function buildGround(radius) {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(1400, 64),
    new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const district = new THREE.Mesh(
    new THREE.CircleGeometry(radius + 45, 72),
    new THREE.MeshStandardMaterial({ color: COLORS.district, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  );
  district.rotation.x = -Math.PI / 2;
  district.position.y = 0.02;
  district.receiveShadow = true;
  scene.add(district);
}

// ── Străzi: carosabil din piatră cubică, trotuare înălțate cu borduri ───────
const SIDEWALK_W = 2.6;   // lățimea trotuarului (m), în afara carosabilului
const ROAD_Y = 0.06, WALK_Y = 0.17, KERB_W = 0.28;
const CORNER_R = 3.2;     // raza de racordare a bordurii la colțuri
let STREETS = [];         // { name, w, pts, len, shops }

function polyLen(pts) { let l = 0; for (let i = 0; i < pts.length - 1; i++) l += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z); return l; }
// Punct + direcție la distanța d de-a lungul poliliniei
function alongPoly(pts, d) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (d <= l || i === pts.length - 2) {
      const t = l > 0 ? Math.max(0, Math.min(1, d / l)) : 0;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / (l || 1), dz: (b.z - a.z) / (l || 1) };
    }
    d -= l;
  }
  return null;
}
// Punctul cade pe carosabilul altei străzi (doar în interiorul segmentelor,
// fără capete: o stradă care se termină nu taie trotuarul celei transversale)
function onOtherRoad(x, z, self, margin) {
  for (const o of STREETS) {
    if (o === self) continue;
    const lim = o.w / 2 + margin;
    for (let i = 0; i < o.pts.length - 1; i++) {
      const a = o.pts[i], b = o.pts[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      if (l2 < 1e-6) continue;
      const t = ((x - a.x) * dx + (z - a.z) * dz) / l2;
      if (t < 0 || t > 1) continue;
      const px = a.x + t * dx - x, pz = a.z + t * dz - z;
      if (px * px + pz * pz < lim * lim) return true;
    }
  }
  return false;
}
function distToPoly(x, z, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distToSegment(x, z, pts[i], pts[i + 1]));
  return d;
}
function lineX(p, d, q, e) { // intersecția dreptelor p + t·d și q + s·e
  const den = d.x * e.z - d.z * e.x;
  if (Math.abs(den) < 1e-6) return null;
  const t = ((q.x - p.x) * e.z - (q.z - p.z) * e.x) / den;
  return { x: p.x + d.x * t, z: p.z + d.z * t };
}

function buildStreets(streets) {
  STREETS = (streets || []).map(s => {
    const pts = ringLocalOpen(s.coords);
    const name = String(s.name || '');
    return { name, w: Number(s.width_m) || 8, pts, len: polyLen(pts),
      shops: s.shops === true || (s.shops !== false && /domneasc/i.test(name)),
      catenary: s.lamps === 'catenary' };
  }).filter(s => s.pts.length >= 2 && s.len > 1);

  const road = new GeoAccumulator(), walk = new GeoAccumulator();
  const roadCol = new THREE.Color(1, 1, 1);
  const walkCol = new THREE.Color(1, 1, 1);
  const kerbCol = new THREE.Color(1.12, 1.1, 1.04);
  const kerbFace = new THREE.Color(0.82, 0.8, 0.76);
  for (const s of STREETS) addRibbon(road, s.pts, s.w, ROAD_Y, roadCol);

  // Trotuare: eșantionate la ≤1,5 m, decupate unde intră pe carosabilul altei străzi
  for (const s of STREETS) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < s.pts.length - 1; i++) {
        const a = s.pts[i], b = s.pts[i + 1];
        const l = Math.hypot(b.x - a.x, b.z - a.z);
        if (l < 0.05) continue;
        const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
        const nx = -dz * side, nz = dx * side;
        const r0 = s.w / 2, r1 = s.w / 2 + SIDEWALK_W;
        const steps = Math.max(1, Math.ceil(l / 1.5));
        for (let k = 0; k < steps; k++) {
          const t0 = (k / steps) * l, t1 = ((k + 1) / steps) * l, tm = (t0 + t1) / 2;
          const mx = a.x + dx * tm + nx * (r0 + SIDEWALK_W / 2), mz = a.z + dz * tm + nz * (r0 + SIDEWALK_W / 2);
          if (onOtherRoad(mx, mz, s, CORNER_R)) continue;
          const P = (t, r, y) => [a.x + dx * t + nx * r, y, a.z + dz * t + nz * r];
          walk.addQuad(P(t0, r0 + KERB_W, WALK_Y), P(t1, r0 + KERB_W, WALK_Y), P(t1, r1, WALK_Y), P(t0, r1, WALK_Y), walkCol);
          walk.addQuad(P(t0, r0, WALK_Y + 0.005), P(t1, r0, WALK_Y + 0.005), P(t1, r0 + KERB_W, WALK_Y + 0.005), P(t0, r0 + KERB_W, WALK_Y + 0.005), kerbCol);
          walk.addQuadN(P(t0, r0, ROAD_Y), P(t1, r0, ROAD_Y), P(t1, r0, WALK_Y + 0.005), P(t0, r0, WALK_Y + 0.005), [-nx, 0, -nz], kerbFace);
        }
        // pană la frângerea poliliniei (umple golul de pe partea convexă)
        if (i < s.pts.length - 2) {
          const c = s.pts[i + 2], l2 = Math.hypot(c.x - b.x, c.z - b.z) || 1;
          const n2x = -((c.z - b.z) / l2) * side, n2z = ((c.x - b.x) / l2) * side;
          const r1b = s.w / 2 + SIDEWALK_W;
          if (!onOtherRoad(b.x + nx * (s.w / 2 + 1), b.z + nz * (s.w / 2 + 1), s, CORNER_R)) {
            walk.addTri([b.x + nx * s.w / 2, WALK_Y, b.z + nz * s.w / 2], [b.x + nx * r1b, WALK_Y, b.z + nz * r1b], [b.x + n2x * r1b, WALK_Y, b.z + n2z * r1b], walkCol);
            walk.addTri([b.x + nx * s.w / 2, WALK_Y, b.z + nz * s.w / 2], [b.x + n2x * r1b, WALK_Y, b.z + n2z * r1b], [b.x + n2x * s.w / 2, WALK_Y, b.z + n2z * s.w / 2], walkCol);
          }
        }
      }
    }
  }

  // Colțuri rotunjite: la fiecare intersecție, racord de rază CORNER_R între borduri
  const done = [];
  for (let ia = 0; ia < STREETS.length; ia++) {
    for (let ib = ia + 1; ib < STREETS.length; ib++) {
      const A = STREETS[ia], B = STREETS[ib];
      for (let i = 0; i < A.pts.length - 1; i++) {
        for (let j = 0; j < B.pts.length - 1; j++) {
          const a0 = A.pts[i], a1 = A.pts[i + 1], b0 = B.pts[j], b1 = B.pts[j + 1];
          const la = Math.hypot(a1.x - a0.x, a1.z - a0.z), lb = Math.hypot(b1.x - b0.x, b1.z - b0.z);
          if (la < 0.5 || lb < 0.5) continue;
          const dA = { x: (a1.x - a0.x) / la, z: (a1.z - a0.z) / la }, dB = { x: (b1.x - b0.x) / lb, z: (b1.z - b0.z) / lb };
          const sin = dA.x * dB.z - dA.z * dB.x;
          if (Math.abs(sin) < 0.34) continue; // aproape paralele (continuări)
          const P = lineX(a0, dA, b0, dB);
          if (!P) continue;
          // P trebuie să fie pe ambele segmente (capetele extremităților prelungite cu lățimea străzii)
          const ta = (P.x - a0.x) * dA.x + (P.z - a0.z) * dA.z, tb = (P.x - b0.x) * dB.x + (P.z - b0.z) * dB.z;
          const exA0 = i === 0 ? B.w / 2 + 1 : 0, exA1 = i === A.pts.length - 2 ? B.w / 2 + 1 : 0;
          const exB0 = j === 0 ? A.w / 2 + 1 : 0, exB1 = j === B.pts.length - 2 ? A.w / 2 + 1 : 0;
          if (ta < -exA0 - 0.01 || ta > la + exA1 + 0.01 || tb < -exB0 - 0.01 || tb > lb + exB1 + 0.01) continue;
          if (done.some(q => Math.hypot(q.x - P.x, q.z - P.z) < 2)) continue;
          done.push(P);
          addCornerFillets(road, walk, A, B, P, dA, dB, roadCol, walkCol, kerbCol, kerbFace);
        }
      }
    }
  }

  const roadGeom = road.build({ uvScale: 2 });
  if (roadGeom) {
    const mesh = new THREE.Mesh(roadGeom, new THREE.MeshStandardMaterial({
      map: pavingTexture('cobble', renderer), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const walkGeom = walk.build({ uvScale: 2 });
  if (walkGeom) {
    const mesh = new THREE.Mesh(walkGeom, new THREE.MeshStandardMaterial({
      map: pavingTexture('slab', renderer), vertexColors: true, roughness: 0.9, side: THREE.DoubleSide,
    }));
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

function addCornerFillets(road, walk, A, B, P, dA, dB, roadCol, walkCol, kerbCol, kerbFace) {
  const nA = { x: -dA.z, z: dA.x }, nB = { x: -dB.z, z: dB.x };
  const R = CORNER_R;
  for (const sa of [-1, 1]) {
    for (const sb of [-1, 1]) {
      const off = (n, s, d) => ({ x: P.x + n.x * s * d, z: P.z + n.z * s * d });
      const O = lineX(off(nA, sa, A.w / 2 + R), dA, off(nB, sb, B.w / 2 + R), dB);
      const C = lineX(off(nA, sa, A.w / 2), dA, off(nB, sb, B.w / 2), dB);
      const Q = lineX(off(nA, sa, A.w / 2 + SIDEWALK_W), dA, off(nB, sb, B.w / 2 + SIDEWALK_W), dB);
      if (!O || !C || !Q) continue;
      const TA = { x: O.x - nA.x * sa * R, z: O.z - nA.z * sa * R };
      const TB = { x: O.x - nB.x * sb * R, z: O.z - nB.z * sb * R };
      // colțul există doar dacă ambele puncte de tangență cad lângă străzile reale
      const fa = { x: TA.x - nA.x * sa * A.w / 2, z: TA.z - nA.z * sa * A.w / 2 };
      const fb = { x: TB.x - nB.x * sb * B.w / 2, z: TB.z - nB.z * sb * B.w / 2 };
      if (distToPoly(fa.x, fa.z, A.pts) > 0.6 || distToPoly(fb.x, fb.z, B.pts) > 0.6) continue;
      if (Math.hypot(C.x - P.x, C.z - P.z) > Math.max(A.w, B.w) * 2.5) continue; // unghi prea ascuțit
      let a0 = Math.atan2(TA.z - O.z, TA.x - O.x), a1 = Math.atan2(TB.z - O.z, TB.x - O.x);
      let da = a1 - a0;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const seg = 8, arc = [];
      for (let k = 0; k <= seg; k++) { const t = a0 + (da * k) / seg; arc.push({ x: O.x + Math.cos(t) * R, z: O.z + Math.sin(t) * R }); }
      for (let k = 0; k < seg; k++) {
        const p = arc[k], q = arc[k + 1];
        road.addTri([C.x, ROAD_Y, C.z], [p.x, ROAD_Y, p.z], [q.x, ROAD_Y, q.z], roadCol);
        const ip = { x: p.x + (O.x - p.x) / R * KERB_W, z: p.z + (O.z - p.z) / R * KERB_W };
        const iq = { x: q.x + (O.x - q.x) / R * KERB_W, z: q.z + (O.z - q.z) / R * KERB_W };
        walk.addQuad([p.x, WALK_Y + 0.005, p.z], [q.x, WALK_Y + 0.005, q.z], [iq.x, WALK_Y + 0.005, iq.z], [ip.x, WALK_Y + 0.005, ip.z], kerbCol);
        const mx = (p.x + q.x) / 2 - O.x, mz = (p.z + q.z) / 2 - O.z, ml = Math.hypot(mx, mz) || 1;
        walk.addQuadN([p.x, ROAD_Y, p.z], [q.x, ROAD_Y, q.z], [q.x, WALK_Y + 0.005, q.z], [p.x, WALK_Y + 0.005, p.z], [mx / ml, 0, mz / ml], kerbFace);
        walk.addTri([Q.x, WALK_Y, Q.z], [ip.x, WALK_Y, ip.z], [iq.x, WALK_Y, iq.z], walkCol);
      }
      const TAo = { x: TA.x + nA.x * sa * SIDEWALK_W, z: TA.z + nA.z * sa * SIDEWALK_W };
      const TBo = { x: TB.x + nB.x * sb * SIDEWALK_W, z: TB.z + nB.z * sb * SIDEWALK_W };
      walk.addTri([Q.x, WALK_Y, Q.z], [TAo.x, WALK_Y, TAo.z], [TA.x, WALK_Y, TA.z], walkCol);
      walk.addTri([Q.x, WALK_Y, Q.z], [TB.x, WALK_Y, TB.z], [TBo.x, WALK_Y, TBo.z], walkCol);
    }
  }
}

function ringLocalOpen(coords) { // polilinie: fără eliminarea ultimului punct
  if (!Array.isArray(coords)) return [];
  return coords.filter(c => Array.isArray(c) && isFinite(c[0]) && isFinite(c[1])).map(toLocal);
}

// Tijă cilindrică între două puncte (cabluri, parapete)
function rod(ax, ay, az, bx, by, bz, r) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 0.001;
  const g = new THREE.CylinderGeometry(r, r, l, 4);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / l, dy / l, dz / l)));
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

// Apă: oglindă ușor lucioasă, maluri de piatră (rocaille), parapetele podețului,
// bazinul fântânii și jetul. 4 draw calls în total.
function buildWater(waters, fountains) {
  if (!waters.length && !fountains.length) return;
  const waterAcc = new GeoAccumulator(), stoneAcc = new GeoAccumulator(), jetAcc = new GeoAccumulator();
  const wcol = new THREE.Color(0xffffff), stone = new THREE.Color(STONE), stoneDark = new THREE.Color(0xa89f8e);
  const rocks = [];
  const rand = rng(1913);
  for (const o of waters) {
    const shape = new THREE.Shape(o.pts.map(p => new THREE.Vector2(p.x, -p.z)));
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); g.translate(0, 0.13, 0);
    waterAcc.addGeometry(g, wcol); g.dispose();
    // pietre neregulate de-a lungul malului
    const ring = o.pts.concat([o.pts[0]]);
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d < l; d += 0.75 + rand() * 0.35) {
        const t = d / l;
        rocks.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: 0.08, rot: rand() * 6.28, s: 0.32 + rand() * 0.38,
          color: new THREE.Color(STONE).lerp(stoneDark, rand()).getHex() });
      }
    }
    // podețul de piatră: parapete joase de o parte și de alta a aleii
    const brg = o.w && Array.isArray(o.w.bridge) && o.w.bridge.length === 2 ? o.w.bridge.map(toLocal) : null;
    if (brg) {
      const [p0, p1] = brg, l = Math.hypot(p1.x - p0.x, p1.z - p0.z) || 1;
      const nx = -(p1.z - p0.z) / l, nz = (p1.x - p0.x) / l, h = 1.7;
      const e0 = { x: p0.x - (p1.x - p0.x) / l * 0.8, z: p0.z - (p1.z - p0.z) / l * 0.8 };
      const e1 = { x: p1.x + (p1.x - p0.x) / l * 0.8, z: p1.z + (p1.z - p0.z) / l * 0.8 };
      for (const sd of [-1, 1]) {
        const ax = e0.x + nx * h * sd, az = e0.z + nz * h * sd, bx = e1.x + nx * h * sd, bz = e1.z + nz * h * sd;
        const wall = new THREE.BoxGeometry(0.34, 0.75, Math.hypot(bx - ax, bz - az));
        wall.rotateY(Math.atan2(bx - ax, bz - az)); wall.translate((ax + bx) / 2, 0.5, (az + bz) / 2);
        stoneAcc.addGeometry(wall, stoneDark); wall.dispose();
        for (const [px, pz] of [[ax, az], [bx, bz]]) {
          const post = new THREE.BoxGeometry(0.5, 1.0, 0.5); post.translate(px, 0.55, pz);
          stoneAcc.addGeometry(post, stone); post.dispose();
        }
      }
    }
  }
  for (const f of fountains) {
    const outer = new THREE.CylinderGeometry(f.r, f.r + 0.05, 0.55, 28, 1, true); outer.translate(f.x, 0.27, f.z);
    const inner = new THREE.CylinderGeometry(f.r - 0.3, f.r - 0.3, 0.55, 28, 1, true); inner.translate(f.x, 0.27, f.z);
    const rim = new THREE.RingGeometry(f.r - 0.32, f.r + 0.02, 28); rim.rotateX(-Math.PI / 2); rim.translate(f.x, 0.55, f.z);
    const ped = new THREE.CylinderGeometry(0.22, 0.4, 1.3, 10); ped.translate(f.x, 0.65, f.z);
    const bowl = new THREE.CylinderGeometry(0.95, 0.3, 0.35, 16); bowl.translate(f.x, 1.42, f.z);
    for (const g of [outer, inner, rim, ped, bowl]) { stoneAcc.addGeometry(g, stone); g.dispose(); }
    const disc = new THREE.CircleGeometry(f.r - 0.3, 28); disc.rotateX(-Math.PI / 2); disc.translate(f.x, 0.4, f.z);
    waterAcc.addGeometry(disc, wcol); disc.dispose();
    const jet = new THREE.ConeGeometry(0.16, 3.4, 8, 1, true); jet.translate(f.x, 1.6 + 1.7, f.z);
    const veil = new THREE.CylinderGeometry(0.95, 0.5, 1.4, 14, 1, true); veil.translate(f.x, 0.75, f.z);
    jetAcc.addGeometry(jet, wcol); jetAcc.addGeometry(veil, wcol); jet.dispose(); veil.dispose();
  }
  const wg = waterAcc.build();
  if (wg) {
    const water = new THREE.Mesh(wg, new THREE.MeshPhongMaterial({
      color: 0x6f8784, specular: 0xd8e2da, shininess: 80, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
    }));
    water.receiveShadow = true;
    scene.add(water);
  }
  const sg = stoneAcc.build();
  if (sg) {
    const m = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }
  const rm = instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), rocks, false);
  if (rm) { rm.receiveShadow = true; scene.add(rm); }
  const jg = jetAcc.build();
  if (jg) scene.add(new THREE.Mesh(jg, new THREE.MeshBasicMaterial({ color: 0xf4f7f6, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide })));
}

function buildPark(park, monuments, extraTrees) {
  if (!park || !Array.isArray(park.polygon)) return;
  const poly = ringLocal(park.polygon);
  if (poly.length < 3) return;
  const shape = new THREE.Shape(poly.map(p => new THREE.Vector2(p.x, -p.z)));
  const grassGeom = new THREE.ShapeGeometry(shape);
  grassGeom.rotateX(-Math.PI / 2);
  const grass = new THREE.Mesh(grassGeom, new THREE.MeshStandardMaterial({ color: COLORS.grass, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  grass.position.y = 0.1;
  grass.receiveShadow = true;
  scene.add(grass);

  const paths = (park.paths || []).map(p => ({ pts: ringLocalOpen(p.coords), w: Number(p.width_m) || 3 })).filter(p => p.pts.length >= 2);
  if (paths.length) {
    const acc = new GeoAccumulator();
    const col = new THREE.Color(COLORS.path);
    for (const p of paths) addRibbon(acc, p.pts, p.w, 0.16, col);
    const mesh = new THREE.Mesh(acc.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // Lacul cu maluri de piatră artificială, podețul și fântâna (amenajarea din 1913-1925)
  const waters = (Array.isArray(park.water) ? park.water : [])
    .map(w => ({ pts: w && Array.isArray(w.polygon) ? ringLocal(w.polygon) : [], w }))
    .filter(o => o.pts.length >= 3);
  const fountains = (Array.isArray(park.fountains) ? park.fountains : []).map(f => {
    const c = Array.isArray(f) && typeof f[0] === 'number' ? f : (f && f.coords);
    if (!Array.isArray(c) || !isFinite(c[0]) || !isFinite(c[1])) return null;
    const p = toLocal(c);
    return { x: p.x, z: p.z, r: Math.min(8, Math.max(1.5, Number(f && f.basin_r_m) || 3)) };
  }).filter(Boolean);
  buildWater(waters, fountains);

  // Copaci: listă explicită sau împrăștiere deterministă în poligon, ferind aleile
  let treePts = [];
  const dense = !Array.isArray(park.trees) && park.trees && park.trees.mode === 'dense';
  const inWater = (x, z, m) => waters.some(o => pointInPoly(x, z, o.pts) || distToPoly(x, z, o.pts.concat([o.pts[0]])) < m)
    || fountains.some(f => Math.hypot(f.x - x, f.z - z) < f.r + m + 3.5);
  if (Array.isArray(park.trees)) {
    treePts = park.trees.filter(c => Array.isArray(c)).map(toLocal);
  } else {
    const count = Math.min(600, Math.max(0, Number(park.trees && park.trees.count) || 100));
    const rand = rng(1930);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of poly) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    const mons = (monuments || []).filter(m => isFinite(m.lon) && isFinite(m.lat)).map(m => toLocal([m.lon, m.lat]));
    let tries = 0;
    while (treePts.length < count && tries < count * 60) {
      tries++;
      const x = minX + rand() * (maxX - minX), z = minZ + rand() * (maxZ - minZ);
      if (!pointInPoly(x, z, poly)) continue;
      // modul „dense”: coronament matur și continuu (fotografia aeriană c. 1936-1940);
      // trunchiurile stau lângă alei, coroanele le acoperă
      const pathM = dense ? 0.9 : 1.6, spacing = dense ? 4.4 : 3.2;
      let ok = !inWater(x, z, dense ? 2.2 : 1.5);
      if (ok && dense && distToPoly(x, z, poly.concat([poly[0]])) < 1.6) ok = false;
      for (const p of paths) {
        if (!ok) break;
        for (let i = 0; i < p.pts.length - 1 && ok; i++) if (distToSegment(x, z, p.pts[i], p.pts[i + 1]) < p.w / 2 + pathM) ok = false;
      }
      if (ok) for (const m of mons) if (Math.hypot(x - m.x, z - m.z) < 7) { ok = false; break; }
      if (ok) for (const t of treePts) if (Math.hypot(x - t.x, z - t.z) < spacing) { ok = false; break; }
      if (ok) treePts.push({ x, z, big: dense });
    }
  }
  // copaci de aliniament (decorativi) pe trotuarele Domnești: aceeași instanță, zero draw calls în plus
  if (Array.isArray(extraTrees)) treePts = treePts.concat(extraTrees);
  if (!treePts.length) return;
  const rand = rng(35);
  const trunkGeom = new THREE.CylinderGeometry(0.16, 0.24, 1, 5);
  trunkGeom.translate(0, 0.5, 0);
  const crownGeom = new THREE.IcosahedronGeometry(1, 0);
  const trunks = new THREE.InstancedMesh(trunkGeom, new THREE.MeshStandardMaterial({ color: COLORS.trunk, roughness: 1 }), treePts.length);
  const crowns = new THREE.InstancedMesh(crownGeom, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), treePts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const c = new THREE.Color();
  treePts.forEach((t, i) => {
    const k = t.street ? 0.62 + rand() * 0.2 : (t.big ? 1.25 + rand() * 0.6 : 0.8 + rand() * 0.6);
    const th = (t.big ? 3.4 : 2.4) * k;
    p.set(t.x, 0, t.z); q.identity(); s.set(k, th, k);
    m.compose(p, q, s); trunks.setMatrixAt(i, m);
    e.set(0, rand() * Math.PI, 0); q.setFromEuler(e);
    const cr = (t.big ? 2.75 : 2.4) * k;
    p.set(t.x, th + cr * 0.75, t.z); s.set(cr, cr * (t.big ? 1.3 : 1.15), cr);
    m.compose(p, q, s); crowns.setMatrixAt(i, m);
    if (t.big) c.setHSL(0.22 + rand() * 0.07, 0.3 + rand() * 0.12, 0.22 + rand() * 0.08);
    else c.setHSL(0.24 + rand() * 0.06, 0.38 + rand() * 0.12, 0.3 + rand() * 0.08);
    crowns.setColorAt(i, c);
  });
  for (const im of [trunks, crowns]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; }
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  scene.add(trunks, crowns);
}

// Culoarea acoperișului: variație deterministă (după id) în paleta stilului
const ROOF_PALETTE = {
  tin: 0x8d9296, slate: 0x575b60, tile: 0x9b5a3c, tileDark: 0x7d4934, copper: 0x6f8f86, flat: 0x7c766e,
};
const ROOF_BY_STYLE = {
  neoclassic: ['slate', 'tin', 'slate'],
  eclectic: ['tin', 'slate', 'tin', 'tile'],
  interwar: ['tile', 'tin', 'tileDark'],
  cubist: ['tin', 'tile'],
  generic: ['tile', 'tileDark', 'tin'],
};
function roofColorFor(b) {
  if (b.roof === 'flat') return ROOF_PALETTE.flat;
  if (b.roof === 'dome' || b.style === 'church') return ROOF_PALETTE.copper;
  const list = ROOF_BY_STYLE[b.style] || ROOF_BY_STYLE.generic;
  return ROOF_PALETTE[list[hashStr(b.id || '') % list.length]];
}

// Calculează înălțimea zidului și adaugă acoperișul (+ coșuri, lucarne,
// coronament) în acumulator. detail = false pentru țesutul generic.
function addRoofFor(acc, b, pts, totalH, wallColor, roofColor, detail) {
  const obb = orientedBox(pts);
  const roof = b.roof || 'flat';
  if (roof === 'flat' || roof === 'flat-plain' || !obb) {
    const wallH = Math.max(2.5, totalH - (roof === 'flat-plain' ? 0 : PARAPET_H));
    return { wallH, add: () => {
      addCap(acc, pts, wallH, new THREE.Color(ROOF_PALETTE.flat));
      if (roof === 'flat-plain') return;
      addParapet(acc, pts, wallH, wallColor.clone().multiplyScalar(0.9));
      if (detail) addBand(acc, ccw(pts), wallH + PARAPET_H - 0.12, 0.16, 0.12, wallColor.clone().lerp(new THREE.Color(0xffffff), 0.3));
    } };
  }
  if (roof === 'dome') {
    const rhg = Math.min(obb.W * 0.3, 4);
    const r = Math.max(1.5, Math.min(obb.W, obb.L) * 0.28);
    const lantern = 1.6;
    let wallH = Math.max(totalH * 0.45, totalH - (0.6 * rhg + r * 0.9 + r + lantern));
    wallH = Math.max(3, Math.min(wallH, totalH - 2));
    const domeBase = wallH + 0.6 * rhg;
    const drumH = Math.max(1, totalH - lantern - r - domeBase);
    return { wallH, add: () => {
      addGableRoof(acc, obb, wallH, rhg, roofColor.clone().lerp(new THREE.Color(ROOF_PALETTE.tin), 0.5), wallColor);
      addDome(acc, obb, domeBase, r, drumH, roofColor, wallColor);
    } };
  }
  const rh = pitchedRoofHeight(roof, obb);
  const wallH = Math.max(2.5, totalH - rh);
  return { wallH, add: () => {
    if (roof === 'gable') addGableRoof(acc, obb, wallH, rh, roofColor, wallColor);
    else if (roof === 'mansard') addMansardRoof(acc, obb, wallH, rh, roofColor);
    else addHipRoof(acc, obb, wallH, rh, roofColor);
    if (b.style === 'church') return;
    addChimneys(acc, b, obb, wallH, rh, roof, detail ? null : wallColor);
    if (detail && roof === 'mansard') addDormers(acc, obb, wallH, rh, Math.min(obb.W * 0.16, 1.6), wallColor, roofColor);
  } };
}

function safeColor(hex, fallback) {
  try {
    if (typeof hex === 'string' && /^#[0-9a-f]{3,8}$/i.test(hex)) return new THREE.Color(hex);
  } catch (e) { /* ignore */ }
  return new THREE.Color(fallback);
}

function infoFrom(obj, kind) {
  return {
    kind,
    id: obj.id,
    name: obj.name || '',
    name_en: obj.name_en || '',
    years: obj.years || '',
    confidence: obj.confidence || (kind === 'monument' ? '' : 'estimated'),
    source_note: obj.source_note || '',
    card: (typeof obj.card === 'string' && /^loc-\d+$/.test(obj.card)) ? obj.card : null,
  };
}

// ── Modele-erou (import dinamic, cu fallback) ────────────────────────────────
const heroCache = new Map();
function loadHeroModule(name) {
  if (typeof name !== 'string' || !/^[a-z0-9-]+$/.test(name)) return Promise.resolve(null);
  if (!heroCache.has(name)) {
    heroCache.set(name, import(`./models3d/${name}.js`).catch((err) => {
      console.warn(`[galati-1930] modelul „${name}” nu e disponibil, folosesc volumul extrudat.`, err && err.message);
      return null;
    }));
  }
  return heroCache.get(name);
}
async function buildHero(name) {
  const mod = await loadHeroModule(name);
  if (!mod) return null;
  const key = Object.keys(mod).find(k => /^build.*Model$/.test(k) && typeof mod[k] === 'function');
  if (!key) return null;
  try {
    const out = mod[key]();
    const g = out && out.isObject3D ? out : (out && out.root && out.root.isObject3D ? out.root : null);
    return g ? mergeByMaterial(g) : null;
  } catch (err) {
    console.warn(`[galati-1930] eroare la construirea modelului „${name}”.`, err);
    return null;
  }
}
// Regula de plasare: recentrare după Box3, y min = 0, fațada -Z rotită spre
// front_bearing_deg (+ hero_rotation_deg), translatare la centroid; fără scalare.
function placeHero(model, x, z, bearingDeg) {
  const wrapper = new THREE.Group();
  wrapper.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (!box.isEmpty()) {
    const c = box.getCenter(new THREE.Vector3());
    model.position.x -= c.x;
    model.position.y -= box.min.y;
    model.position.z -= c.z;
  }
  wrapper.rotation.y = -THREE.MathUtils.degToRad(Number(bearingDeg) || 0);
  wrapper.position.set(x, 0, z);
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return wrapper;
}

// Umbră de contact „coaptă”: inel întunecat la baza clădirii (MultiplyBlending)
function addAO(acc, ring, dark) {
  const r1 = offsetRing(ring, 0.8), r2 = offsetRing(ring, 2.6), n = ring.length, y = 0.2;
  const c0 = dark, c1 = dark + (1 - dark) * 0.62, c2 = 1;
  const push = (p, c) => { acc.pos.push(p.x, y, p.z); acc.nor.push(0, 1, 0); acc.col.push(c, c, c); };
  const quad = (a, b, c, d, ca, cb) => { push(a, ca); push(b, ca); push(c, cb); push(a, ca); push(c, cb); push(d, cb); };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    quad(ring[i], ring[j], r1[j], r1[i], c0, c1);
    quad(r1[i], r1[j], r2[j], r2[i], c1, c2);
  }
}
// Laturile dinspre o stradă comercială (Domnească): paralele și aproape de ax
function findShopEdges(ring, streets) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const e = edgeOut(p, q);
    if (e.l < 3) continue;
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, dx = (q.x - p.x) / e.l, dz = (q.z - p.z) / e.l;
    let hit = false;
    for (const s of streets) {
      for (let k = 0; k < s.pts.length - 1 && !hit; k++) {
        const a = s.pts[k], b = s.pts[k + 1];
        const sl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        if (Math.abs(dx * (b.x - a.x) / sl + dz * (b.z - a.z) / sl) < 0.85) continue;
        // latura trebuie să privească spre stradă
        if ((a.x - mx) * e.x + (a.z - mz) * e.z < 0 && (b.x - mx) * e.x + (b.z - mz) * e.z < 0) continue;
        if (distToSegment(mx, mz, a, b) < s.w / 2 + SIDEWALK_W + 7) hit = true;
      }
      if (hit) break;
    }
    if (hit) out.push(i);
  }
  return out;
}

// Ecran de cinematograf în aer liber: panou alb în ramă închisă, pe stâlpi, cu rânduri
// de bănci în curte (băncile sunt decor). Un singur mesh, pickable.
function buildScreen(b, pts, totalH, info, outlinePos) {
  const o = orientedBox(pts);
  if (!o) return;
  const br = THREE.MathUtils.degToRad(Number(b.front_bearing_deg) || 0);
  const sgn = (Math.sin(br) * o.vx - Math.cos(br) * o.vz) >= 0 ? 1 : -1;  // fața privește spre +v sau -v
  const acc = new GeoAccumulator();
  const white = safeColor(b.color, 0xf2efe6), dark = new THREE.Color(0x3b3832), wood = new THREE.Color(WOOD);
  const L = Math.max(4, o.L), H = Math.max(4, totalH), y0 = Math.min(2.2, H * 0.28);
  boxOnObb(acc, o, 0, -sgn * 0.18, y0 - 0.3, L + 0.5, H - y0 + 0.5, 0.3, dark);          // rama
  boxOnObb(acc, o, 0, sgn * 0.02, y0, L, H - y0 - 0.15, 0.08, white);                     // pânza
  for (const a of [-L / 2 + 0.6, 0, L / 2 - 0.6]) {
    boxOnObb(acc, o, a, -sgn * 0.18, 0, 0.32, y0, 0.32, dark);                            // stâlpi
    boxOnObb(acc, o, a, -sgn * 1.4, 0, 0.2, 0.2, 2.4, dark);                              // contrafișe (talpă)
  }
  for (let r = 0; r < 7; r++) {
    for (let a = -L / 2 + 1.5; a <= L / 2 - 1.4; a += 2.1) {
      boxOnObb(acc, o, a, sgn * (5 + r * 1.55), 0.42, 1.8, 0.06, 0.42, wood);
      boxOnObb(acc, o, a, sgn * (5 + r * 1.55 + 0.2), 0.48, 1.8, 0.34, 0.05, wood);
      boxOnObb(acc, o, a, sgn * (5 + r * 1.55), 0, 1.5, 0.42, 0.06, dark);
    }
  }
  const g = acc.build();
  if (!g) return;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.pick = info;
  mesh.userData.highlightMats = [mat];
  scene.add(mesh);
  pickables.push(mesh);
  if (b.confidence !== 'documented') {
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(L + 0.5, H - y0 + 0.5, 0.3), 30);
    const m4 = new THREE.Matrix4().makeBasis(new THREE.Vector3(o.ux, 0, o.uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(o.vx, 0, o.vz));
    const c = obbPoint(o, 0, -sgn * 0.18, y0 - 0.3 + (H - y0 + 0.5) / 2);
    m4.setPosition(c[0], c[1], c[2]);
    edges.applyMatrix4(m4);
    const ep = edges.attributes.position;
    for (let i = 0; i < ep.count; i++) outlinePos.push(ep.getX(i), ep.getY(i), ep.getZ(i));
    edges.dispose();
  }
}

async function buildBuildings(buildings) {
  const list = (buildings || []).filter(b => b && Array.isArray(b.footprint));
  // Eroii mai întâi: dacă modelul se încarcă, nu mai construim volumul extrudat
  const heroModels = await Promise.all(list.map(b => (b.hero && b.confidence !== 'filler') ? buildHero(b.hero) : null));

  const roofAcc = new GeoAccumulator();
  const fillerAcc = new GeoAccumulator();
  const aoAcc = new GeoAccumulator();
  const outlinePos = [];
  const fillerColor = new THREE.Color(COLORS.filler);
  const white = new THREE.Color(0xffffff);
  const shopStreets = STREETS.filter(s => s.shops);

  list.forEach((b, idx) => {
    const pts = ringLocal(b.footprint);
    if (pts.length < 3 || Math.abs(signedArea(pts)) < 1) return;
    const ring = ccw(pts);
    const floors = Math.max(1, Number(b.floors) || 1);
    const totalH = Math.max(3, Number(b.height_m) || floors * FLOOR_H + 1);
    const conf = b.confidence === 'documented' || b.confidence === 'filler' ? b.confidence : 'estimated';
    addAO(aoAcc, ring, conf === 'filler' ? 0.8 : 0.66);

    if (conf === 'filler') {
      const fb = { ...b, roof: b.roof === 'flat' ? 'flat-plain' : (b.roof === 'dome' ? 'hip' : b.roof) };
      const r = addRoofFor(fillerAcc, fb, pts, totalH, fillerColor, fillerColor, false);
      const body = buildWalls(pts, r.wallH, BAY_W);
      fillerAcc.addGeometry(body, fillerColor);
      body.dispose();
      r.add();
      return;
    }

    const info = infoFrom(b, 'building');
    const hero = heroModels[idx];
    if (hero) {
      const c = centroid(pts);
      const bearing = (Number(b.front_bearing_deg) || 0) + (Number(b.hero_rotation_deg) || 0);
      const placed = placeHero(hero, c.x, c.z, bearing);
      placed.userData.pick = info;
      scene.add(placed);
      pickables.push(placed);
      return;
    }

    if (b.kind === 'screen') { buildScreen(b, pts, totalH, info, outlinePos); return; }

    const wallColor = safeColor(b.color, 0xd9c7a3);
    const roofColor = new THREE.Color(roofColorFor(b));
    const trim = wallColor.clone().lerp(white, 0.32);
    const style = b.style || 'generic';
    const shopEdges = (b.shops === false || style === 'church') ? [] : findShopEdges(ring, shopStreets);
    const start = roofAcc.triCount;
    const r = addRoofFor(roofAcc, b, pts, totalH, wallColor, roofColor, true);
    r.add();
    const groundH = r.wallH / floors;
    if (b.roof === 'flat') addBand(roofAcc, ring, r.wallH - 0.32, 0.32, 0.18, trim);  // cornișă sub atic
    else addBand(roofAcc, ring, r.wallH - 0.4, 0.46, 0.34, trim);                     // cornișă la streașină
    if (floors >= 2) addBand(roofAcc, ring, groundH - 0.12, 0.24, 0.1, trim);         // brâu parter / etaj
    addBand(roofAcc, ring, 0, 0.55, 0.07, wallColor.clone().multiplyScalar(0.76));    // soclu
    if (shopEdges.length) addAwnings(roofAcc, b, ring, shopEdges, groundH);

    const body = buildWalls(pts, r.wallH, style === 'church' ? 5 : BAY_W);
    const wallMat = new THREE.MeshStandardMaterial({
      map: facadeTexture(style, floors, conf === 'estimated', shopEdges.length > 0, renderer),
      color: wallColor,
      roughness: 0.92,
    });
    const mesh = new THREE.Mesh(body, wallMat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.pick = info;
    mesh.userData.highlightMats = [wallMat];
    scene.add(mesh);
    pickables.push(mesh);
    roofRanges.push({ start, end: roofAcc.triCount, target: mesh });

    if (conf === 'estimated') {
      const edges = new THREE.EdgesGeometry(body, 30);
      const ep = edges.attributes.position;
      for (let i = 0; i < ep.count; i++) outlinePos.push(ep.getX(i), ep.getY(i), ep.getZ(i));
      edges.dispose();
    }
  });

  const roofGeom = roofAcc.build();
  if (roofGeom) {
    roofMesh = new THREE.Mesh(roofGeom, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    roofMesh.castShadow = true; roofMesh.receiveShadow = true;
    scene.add(roofMesh);
    pickables.push(roofMesh);
  }
  const fillerGeom = fillerAcc.build();
  if (fillerGeom) {
    const filler = new THREE.Mesh(fillerGeom, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: true,
    }));
    filler.castShadow = true; filler.receiveShadow = true;
    filler.renderOrder = 2;
    scene.add(filler); // fără click: nu intră în pickables
  }
  const aoGeom = aoAcc.build();
  if (aoGeom) {
    const ao = new THREE.Mesh(aoGeom, new THREE.MeshBasicMaterial({
      vertexColors: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true,
      depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    }));
    ao.renderOrder = 1;
    scene.add(ao);
  }
  if (outlinePos.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(outlinePos, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineDashedMaterial({ color: COLORS.outline, dashSize: 1.2, gapSize: 0.9, transparent: true, opacity: 0.85 }));
    lines.computeLineDistances();
    scene.add(lines);
  }
}

async function buildMonuments(monuments) {
  const list = (monuments || []).filter(m => m && isFinite(m.lon) && isFinite(m.lat));
  const models = await Promise.all(list.map(m => m.hero ? buildHero(m.hero) : null));
  list.forEach((m, i) => {
    const p = toLocal([m.lon, m.lat]);
    const info = infoFrom(m, 'monument');
    let obj;
    if (models[i]) {
      obj = placeHero(models[i], p.x, p.z, m.rotation_deg);
    } else {
      // Fallback: soclu de piatră + siluetă de bronz
      obj = new THREE.Group();
      const stoneMat = new THREE.MeshStandardMaterial({ color: COLORS.stone, roughness: 0.9 });
      const bronzeMat = new THREE.MeshStandardMaterial({ color: COLORS.bronze, roughness: 0.55, metalness: 0.4 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 3.2), stoneMat);
      base.position.y = 0.25;
      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.4, 2.0), stoneMat);
      ped.position.y = 0.5 + 1.2;
      const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 2.1, 8), bronzeMat);
      fig.position.y = 2.9 + 1.05;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), bronzeMat);
      head.position.y = 2.9 + 2.3;
      obj.add(base, ped, fig, head);
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      obj.position.set(p.x, 0, p.z);
      obj.rotation.y = -THREE.MathUtils.degToRad(Number(m.rotation_deg) || 0);
    }
    obj.userData.pick = info;
    scene.add(obj);
    pickables.push(obj);
  });
}

// ── Interacțiune: hover + click ──────────────────────────────────────────────
function resolvePick(hit) {
  if (!hit) return null;
  if (hit.object === roofMesh) {
    const r = roofRanges.find(rr => hit.faceIndex >= rr.start && hit.faceIndex < rr.end);
    return r ? r.target : null;
  }
  let o = hit.object;
  while (o && !o.userData.pick) o = o.parent;
  return o || null;
}
function pickAt(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(pickables, true);
  return resolvePick(hits[0]);
}

function highlightMaterials(obj) {
  if (!obj) return [];
  if (obj.userData.highlightMats) return obj.userData.highlightMats;
  const mats = new Set();
  obj.traverse(o => {
    if (!o.isMesh) return;
    for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) if (mt && mt.emissive) mats.add(mt);
  });
  obj.userData.highlightMats = [...mats];
  return obj.userData.highlightMats;
}
function setGlow(obj, hex) {
  for (const mt of highlightMaterials(obj)) {
    if (mt.userData.baseEmissive === undefined) mt.userData.baseEmissive = mt.emissive.getHex();
    mt.emissive.setHex(hex == null ? mt.userData.baseEmissive : hex);
  }
}
function refreshGlow(prev) {
  if (prev && prev !== hovered && prev !== selected) setGlow(prev, null);
  if (selected) setGlow(selected, 0x4a3410);
  if (hovered && hovered !== selected) setGlow(hovered, 0x2a1d08);
  needsRender = true;
}

function bindPointer() {
  const el = renderer.domElement;
  let down = null;
  let moveQueued = false, lastMove = null;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 6) return;
    const obj = pickAt(e.clientX, e.clientY);
    const prev = selected;
    selected = obj;
    refreshGlow(prev);
    showInfo(obj ? obj.userData.pick : null);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    lastMove = e;
    if (moveQueued) return;
    moveQueued = true;
    requestAnimationFrame(() => {
      moveQueued = false;
      if (!lastMove || disposed) return;
      const obj = pickAt(lastMove.clientX, lastMove.clientY);
      if (obj !== hovered) {
        const prev = hovered;
        hovered = obj;
        refreshGlow(prev);
        canvasWrap.classList.toggle('is-hover', !!obj);
      }
    });
  });
  el.addEventListener('pointerleave', () => {
    if (!hovered) return;
    const prev = hovered; hovered = null; refreshGlow(prev);
    canvasWrap.classList.remove('is-hover');
  });
}

// ── Panou de detalii ─────────────────────────────────────────────────────────
let currentInfo = null;
function showInfo(info) {
  currentInfo = info;
  const empty = document.getElementById('g1930-empty');
  const detail = document.getElementById('g1930-detail');
  if (!info) { empty.hidden = false; detail.hidden = true; return; }
  empty.hidden = true; detail.hidden = false;
  const en = isEn();
  document.getElementById('g1930-name').textContent = (en && info.name_en) ? info.name_en : (info.name || info.name_en || '');
  document.getElementById('g1930-years').textContent = info.years || tx('years_unknown');
  const badge = document.getElementById('g1930-badge');
  badge.className = 'g1930-badge';
  if (info.confidence) {
    badge.hidden = false;
    badge.classList.add(info.confidence);
    badge.textContent = tx(info.confidence);
  } else {
    badge.hidden = true;
  }
  document.getElementById('g1930-source').textContent = info.source_note || tx('no_source');
  const actions = document.getElementById('g1930-actions');
  actions.textContent = '';
  if (info.card) {
    const a = document.createElement('a');
    a.className = 'dossier-link-btn';
    a.href = en ? `loc/en/${info.card}.html` : `loc/${info.card}.html`;
    a.textContent = tx('open_card');
    const b = document.createElement('a');
    b.className = 'dossier-link-btn secondary';
    b.href = `index.html?loc=${info.card}#map`;
    b.textContent = tx('on_map');
    actions.append(a, b);
  }
  if (window.matchMedia('(max-width: 960px)').matches) {
    document.getElementById('g1930-info').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}
function renderSources() {
  const ul = document.getElementById('g1930-sources');
  if (!ul || !sceneData) return;
  ul.textContent = '';
  const src = (sceneData.meta && Array.isArray(sceneData.meta.sources)) ? sceneData.meta.sources : [];
  for (const s of src) {
    if (typeof s !== 'string') continue;
    const li = document.createElement('li');
    li.textContent = s;
    ul.appendChild(li);
  }
}

// ── Camera ───────────────────────────────────────────────────────────────────
function setView(pos, target) {
  camera.position.copy(pos);
  controls.target.copy(target);
  controls.update();
  needsRender = true;
}
// ── Comutatoare: detalii (mobilier + trecători), trecători, foto de epocă ───
function storedPref(key, fallback) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : v === '1'; } catch (e) { return fallback; }
}
function storePref(key, val) { try { localStorage.setItem(key, val ? '1' : '0'); } catch (e) { /* mod privat */ } }
function setI18nLabel(btn, key) {
  btn.setAttribute('data-i18n', key);
  btn.textContent = (typeof window.t === 'function' && window.t(key) !== key) ? window.t(key) : btn.textContent;
}
function bindToggles() {
  const detailBtn = document.getElementById('g1930-detail-toggle');
  const peopleBtn = document.getElementById('g1930-people-toggle');
  const sepiaBtn = document.getElementById('g1930-sepia-toggle');
  const stage = document.getElementById('g1930-stage');
  const state = {
    detail: storedPref('g1930-detail', true),
    people: storedPref('g1930-people', true),
    sepia: storedPref('g1930-sepia', false),
  };
  const apply = () => {
    if (decor.furniture) decor.furniture.visible = state.detail;
    if (decor.people) decor.people.visible = state.detail && state.people;
    if (detailBtn) {
      detailBtn.setAttribute('aria-pressed', String(state.detail));
      setI18nLabel(detailBtn, state.detail ? 'g1930.detail_more' : 'g1930.detail_less');
    }
    if (peopleBtn) {
      peopleBtn.setAttribute('aria-pressed', String(state.people && state.detail));
      peopleBtn.disabled = !state.detail;
      setI18nLabel(peopleBtn, state.people && state.detail ? 'g1930.people_on' : 'g1930.people_off');
    }
    if (sepiaBtn) sepiaBtn.setAttribute('aria-pressed', String(state.sepia));
    if (stage) stage.classList.toggle('is-sepia', state.sepia);
    needsRender = true;
  };
  if (detailBtn) detailBtn.addEventListener('click', () => { state.detail = !state.detail; storePref('g1930-detail', state.detail); apply(); });
  if (peopleBtn) peopleBtn.addEventListener('click', () => { state.people = !state.people; storePref('g1930-people', state.people); apply(); });
  if (sepiaBtn) sepiaBtn.addEventListener('click', () => { state.sepia = !state.sepia; storePref('g1930-sepia', state.sepia); apply(); });
  apply();
}

function bindToolbar() {
  const reset = document.getElementById('g1930-reset');
  const top = document.getElementById('g1930-top');
  const activate = (btn) => { [reset, top].forEach(b => b && b.classList.toggle('active', b === btn)); };
  if (reset) reset.addEventListener('click', () => { setView(INITIAL_VIEW.pos, INITIAL_VIEW.target); activate(reset); });
  if (top) top.addEventListener('click', () => {
    const h = (sceneData && sceneData.meta && sceneData.meta.radius_m || 180) * 2.1;
    setView(new THREE.Vector3(0, h, 0.01), new THREE.Vector3(0, 0, 0)); activate(top);
  });
}

// ── Curățenie la părăsirea paginii ───────────────────────────────────────────
function disposeAll() {
  if (disposed) return;
  disposed = true;
  cancelAnimationFrame(rafId);
  window.removeEventListener('resize', onResize);
  if (scene) {
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const mt of mats) { if (mt.map) mt.map.dispose(); mt.dispose(); }
    });
  }
  textureCache.forEach(t => t.dispose());
  textureCache.clear();
  if (controls) controls.dispose();
  if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
}

// ── Pornire ──────────────────────────────────────────────────────────────────
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

async function main() {
  if (!canvasWrap) return;
  if (!webglAvailable()) { setStatus(tx('no_webgl'), true); return; }
  let data;
  try {
    const res = await fetch(SCENE_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (err) {
    console.warn('[galati-1930] nu am putut încărca scena:', err && err.message);
    setStatus(tx('load_error'), true);
    return;
  }
  sceneData = data;
  const meta = data.meta || {};
  const center = meta.center && isFinite(meta.center.lat) && isFinite(meta.center.lon) ? meta.center : { lat: LAT0, lon: LON0 };
  setProjection(center);
  const radius = Number(meta.radius_m) || 180;
  maxTargetR = radius + 80;
  INITIAL_VIEW = {
    pos: new THREE.Vector3(radius * 0.8, radius * 0.72, radius * 1.05),
    target: new THREE.Vector3(0, 0, 0),
  };

  initRenderer();
  configureShadowArea(radius);
  buildGround(radius);
  prepareBuildingRings(data.buildings);
  buildStreets(data.streets);
  const streetItems = planStreetItems(radius);
  buildPark(data.park, data.monuments, streetItems.trees);
  await Promise.all([buildBuildings(data.buildings), buildMonuments(data.monuments)]);
  buildDecor(data, radius, streetItems.lamps, streetItems.catenary);
  bindPointer();
  bindToolbar();
  bindToggles();
  renderSources();
  setStatus(null);
  needsRender = true;
  loop();
  // Hook pentru testare / depanare (fără efecte asupra paginii)
  window.__g1930 = { ready: true, pickables: pickables.length, camera, controls, renderer,
    stats() { renderer.render(scene, camera); const r = renderer.info.render; return { calls: r.calls, triangles: r.triangles }; } };
}

window.addEventListener('langchange', () => { if (currentInfo) showInfo(currentInfo); });
window.__render3DPageI18n = () => { if (currentInfo) showInfo(currentInfo); };
window.addEventListener('pagehide', (e) => { if (!e.persisted) disposeAll(); });

main().catch((err) => {
  console.error('[galati-1930]', err);
  setStatus(tx('load_error'), true);
});
