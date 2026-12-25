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
  build() {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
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

// ── Texturi procedurale de fațadă (cache după stil + niveluri + hașură) ──────
const textureCache = new Map();
function facadeTexture(style, floors, hatched, renderer) {
  floors = Math.max(1, Math.min(8, Math.round(floors || 1)));
  const key = `${style}|${floors}|${hatched ? 1 : 0}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const W = 128, FH = 96, H = FH * floors;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#f6f1e7'; g.fillRect(0, 0, W, H);
  const winColor = '#3b3833';
  for (let f = 0; f < floors; f++) {
    const top = H - (f + 1) * FH; // nivelul 0 = parter, jos
    if (style === 'church') {
      // ferestre înalte, arcuite, o singură „fereastră” pe toată înălțimea
      if (f === 0) {
        const wh = Math.min(H * 0.55, FH * 1.6);
        const y0 = H - FH * 0.25 - wh;
        g.fillStyle = winColor;
        g.fillRect(W * 0.38, y0 + W * 0.12, W * 0.24, wh - W * 0.12);
        g.beginPath(); g.arc(W * 0.5, y0 + W * 0.12, W * 0.12, Math.PI, 0); g.fill();
      }
      continue;
    }
    if (f === 0) {
      g.fillStyle = '#ddd5c6'; g.fillRect(0, top, W, FH); // soclu / parter
      g.fillStyle = winColor;
      if (style === 'interwar' || style === 'eclectic' || style === 'generic') {
        g.fillRect(W * 0.18, top + FH * 0.22, W * 0.64, FH * 0.62); // vitrină
      } else {
        g.fillRect(W * 0.34, top + FH * 0.26, W * 0.32, FH * 0.58);
      }
      g.fillStyle = '#c9bfae'; g.fillRect(0, top, W, FH * 0.07); // brâu peste parter
      continue;
    }
    g.fillStyle = winColor;
    if (style === 'cubist' || style === 'interwar') {
      g.fillRect(W * 0.16, top + FH * 0.3, W * 0.68, FH * 0.42);
      g.fillStyle = '#e6dfd2'; g.fillRect(W * 0.49, top + FH * 0.3, W * 0.02, FH * 0.42);
    } else {
      g.fillRect(W * 0.33, top + FH * 0.24, W * 0.34, FH * 0.56);
      g.fillStyle = '#e8e1d4'; g.fillRect(W * 0.49, top + FH * 0.24, W * 0.02, FH * 0.56);
      if (style === 'neoclassic' || style === 'eclectic') { // ancadrament + fronton
        g.fillStyle = '#d2c8b6';
        g.fillRect(W * 0.28, top + FH * 0.14, W * 0.44, FH * 0.07);
        g.fillRect(W * 0.3, top + FH * 0.8, W * 0.4, FH * 0.05);
      }
    }
    if (style === 'neoclassic') { g.fillStyle = '#d8cfbf'; g.fillRect(0, top + FH - 3, W, 3); }
  }
  // cornișă
  g.fillStyle = '#c4b9a6'; g.fillRect(0, 0, W, Math.max(5, FH * 0.08));
  g.fillStyle = '#9d9282'; g.fillRect(0, Math.max(5, FH * 0.08), W, 2);
  if (hatched) {
    // hașură discretă pentru clădirile estimate
    g.strokeStyle = 'rgba(110, 76, 27, 0.28)'; g.lineWidth = 3;
    for (let x = -H; x < W + H; x += 18) {
      g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  textureCache.set(key, tex);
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
  scene.background = new THREE.Color(COLORS.background);
  scene.fog = new THREE.Fog(COLORS.background, 480, 1200);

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

function buildStreets(streets) {
  const acc = new GeoAccumulator();
  const col = new THREE.Color(COLORS.street);
  for (const s of streets || []) {
    const pts = ringLocalOpen(s.coords);
    addRibbon(acc, pts, Number(s.width_m) || 8, 0.06, col);
  }
  const g = acc.build();
  if (!g) return;
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}
function ringLocalOpen(coords) { // polilinie: fără eliminarea ultimului punct
  if (!Array.isArray(coords)) return [];
  return coords.filter(c => Array.isArray(c) && isFinite(c[0]) && isFinite(c[1])).map(toLocal);
}

function buildPark(park, monuments) {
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

  // Copaci: listă explicită sau împrăștiere deterministă în poligon, ferind aleile
  let treePts = [];
  if (Array.isArray(park.trees)) {
    treePts = park.trees.filter(c => Array.isArray(c)).map(toLocal);
  } else {
    const count = Math.min(600, Math.max(0, Number(park.trees && park.trees.count) || 100));
    const rand = rng(1930);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of poly) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    const mons = (monuments || []).filter(m => isFinite(m.lon) && isFinite(m.lat)).map(m => toLocal([m.lon, m.lat]));
    let tries = 0;
    while (treePts.length < count && tries < count * 40) {
      tries++;
      const x = minX + rand() * (maxX - minX), z = minZ + rand() * (maxZ - minZ);
      if (!pointInPoly(x, z, poly)) continue;
      let ok = true;
      for (const p of paths) {
        for (let i = 0; i < p.pts.length - 1 && ok; i++) if (distToSegment(x, z, p.pts[i], p.pts[i + 1]) < p.w / 2 + 1.6) ok = false;
        if (!ok) break;
      }
      if (ok) for (const m of mons) if (Math.hypot(x - m.x, z - m.z) < 7) { ok = false; break; }
      if (ok) for (const t of treePts) if (Math.hypot(x - t.x, z - t.z) < 3.2) { ok = false; break; }
      if (ok) treePts.push({ x, z });
    }
  }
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
    const k = 0.8 + rand() * 0.6;
    const th = 2.4 * k;
    p.set(t.x, 0, t.z); q.identity(); s.set(k, th, k);
    m.compose(p, q, s); trunks.setMatrixAt(i, m);
    e.set(0, rand() * Math.PI, 0); q.setFromEuler(e);
    const cr = 2.4 * k;
    p.set(t.x, th + cr * 0.75, t.z); s.set(cr, cr * 1.15, cr);
    m.compose(p, q, s); crowns.setMatrixAt(i, m);
    c.setHSL(0.24 + rand() * 0.06, 0.38 + rand() * 0.12, 0.3 + rand() * 0.08);
    crowns.setColorAt(i, c);
  });
  for (const im of [trunks, crowns]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; }
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  scene.add(trunks, crowns);
}

// Volum extrudat din contur; v-ul UV pe pereți = y / înălțimea zidului
function extrudeBody(pts, wallH) {
  let ring = pts;
  if (signedArea(ring) < 0) ring = ring.slice().reverse();
  const shape = new THREE.Shape(ring.map(p => new THREE.Vector2(p.x, -p.z)));
  const geom = new THREE.ExtrudeGeometry(shape, { depth: wallH, bevelEnabled: false, steps: 1 });
  geom.rotateX(-Math.PI / 2);
  const side = geom.groups.find(gr => gr.materialIndex === 1);
  if (side && geom.attributes.uv) {
    const uv = geom.attributes.uv, pos = geom.attributes.position;
    for (let i = side.start; i < side.start + side.count; i++) {
      uv.setXY(i, uv.getX(i) / BAY_W, pos.getY(i) / wallH);
    }
    uv.needsUpdate = true;
  }
  return geom;
}

function roofColorFor(b) {
  if (b.roof === 'flat') return COLORS.roofFlat;
  if (b.roof === 'dome' || b.style === 'church') return COLORS.roofCopper;
  if (b.style === 'generic') return COLORS.roofTile;
  return COLORS.roofZinc;
}

// Calculează înălțimea zidului și adaugă acoperișul în acumulator
function addRoofFor(acc, b, pts, totalH, wallColor, roofColor) {
  const obb = orientedBox(pts);
  const roof = b.roof || 'flat';
  if (roof === 'flat' || !obb) {
    const wallH = Math.max(2.5, totalH - PARAPET_H);
    return { wallH, add: () => addParapet(acc, pts, wallH, wallColor.clone().multiplyScalar(0.88)) };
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
      addGableRoof(acc, obb, wallH, rhg, roofColor.clone().lerp(new THREE.Color(COLORS.roofZinc), 0.5), wallColor);
      addDome(acc, obb, domeBase, r, drumH, roofColor, wallColor);
    } };
  }
  const rh = pitchedRoofHeight(roof, obb);
  const wallH = Math.max(2.5, totalH - rh);
  return { wallH, add: () => {
    if (roof === 'gable') addGableRoof(acc, obb, wallH, rh, roofColor, wallColor);
    else if (roof === 'mansard') addMansardRoof(acc, obb, wallH, rh, roofColor);
    else addHipRoof(acc, obb, wallH, rh, roofColor);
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
    return g;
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

async function buildBuildings(buildings) {
  const list = (buildings || []).filter(b => b && Array.isArray(b.footprint));
  // Eroii mai întâi: dacă modelul se încarcă, nu mai construim volumul extrudat
  const heroModels = await Promise.all(list.map(b => (b.hero && b.confidence !== 'filler') ? buildHero(b.hero) : null));

  const roofAcc = new GeoAccumulator();
  const fillerAcc = new GeoAccumulator();
  const outlinePos = [];
  const capMat = new THREE.MeshStandardMaterial({ color: COLORS.roofFlat, roughness: 0.95 });
  const fillerColor = new THREE.Color(COLORS.filler);

  list.forEach((b, idx) => {
    const pts = ringLocal(b.footprint);
    if (pts.length < 3 || Math.abs(signedArea(pts)) < 1) return;
    const floors = Math.max(1, Number(b.floors) || 1);
    const totalH = Math.max(3, Number(b.height_m) || floors * FLOOR_H + 1);
    const conf = b.confidence === 'documented' || b.confidence === 'filler' ? b.confidence : 'estimated';

    if (conf === 'filler') {
      const r = addRoofFor(fillerAcc, { ...b, roof: b.roof === 'flat' ? 'flat-plain' : (b.roof === 'dome' ? 'hip' : b.roof) }, pts, totalH, fillerColor, fillerColor);
      const body = extrudeBody(pts, r.wallH);
      fillerAcc.addGeometry(body, fillerColor);
      body.dispose();
      if (b.roof !== 'flat') r.add();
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

    const wallColor = safeColor(b.color, 0xd9c7a3);
    const roofColor = new THREE.Color(roofColorFor(b));
    const start = roofAcc.triCount;
    const r = addRoofFor(roofAcc, b, pts, totalH, wallColor, roofColor);
    r.add();
    const body = extrudeBody(pts, r.wallH);
    const wallMat = new THREE.MeshStandardMaterial({
      map: facadeTexture(b.style || 'generic', floors, conf === 'estimated', renderer),
      color: wallColor,
      roughness: 0.92,
    });
    const mesh = new THREE.Mesh(body, [capMat, wallMat]);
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
  buildStreets(data.streets);
  buildPark(data.park, data.monuments);
  await Promise.all([buildBuildings(data.buildings), buildMonuments(data.monuments)]);
  bindPointer();
  bindToolbar();
  renderSources();
  setStatus(null);
  needsRender = true;
  loop();
  // Hook pentru testare / depanare (fără efecte asupra paginii)
  window.__g1930 = { ready: true, pickables: pickables.length, camera, controls };
}

window.addEventListener('langchange', () => { if (currentInfo) showInfo(currentInfo); });
window.__render3DPageI18n = () => { if (currentInfo) showInfo(currentInfo); };
window.addEventListener('pagehide', (e) => { if (!e.persisted) disposeAll(); });

main().catch((err) => {
  console.error('[galati-1930]', err);
  setStatus(tx('load_error'), true);
});
