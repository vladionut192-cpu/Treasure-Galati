// Heritage Galați: model 3D procedural (erou pentru „Galați 1930”):
// Hotel Bristol, Str. Domnească nr. 30/34, peste drum de Parcul Municipal (azi Parcul Eminescu)
// Ridicat cca. 1880 · Demolat (card loc-122)
//
// Convenție (SPEC, Interfața 2): metri, Y în sus, sol la y = 0, originea în centrul
// amprentei la sol, fațada principală (spre parc) privește spre -Z.
// Stil vizual aliniat cu casa-helder.js (aceleași materiale de bază, cornișe, ancadramente).

import * as THREE from '../../vendor/three/three.module.min.js';

// ── Texturi procedurale pe Canvas (fără fișiere externe, CSP-safe) ──────────

function makeStuccoTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 ? 'rgba(70,55,35,0.05)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeRusticationTexture() {
  // Bosaje orizontale pentru parter și pilaștrii de colț
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) {
    ctx.fillStyle = 'rgba(60,48,32,0.35)';
    ctx.fillRect(0, y, 128, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(0, y + 4, 128, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  return tex;
}

function makeRailingTexture() {
  // Balustradă de fier forjat (cu volute simplificate), folosită cu alphaTest
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.strokeStyle = '#151515';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 3, 252, 58);
  ctx.lineWidth = 3;
  for (let x = 16; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x, 60);
    ctx.stroke();
  }
  ctx.lineWidth = 2.5;
  for (let x = 0; x < 256; x += 32) {
    ctx.beginPath();
    ctx.arc(x + 16, 32, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeAwningTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  const stripes = 8;
  const sw = 128 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f3ead8' : '#8e2c24';
    ctx.fillRect(i * sw, 0, sw, 64);
  }
  return new THREE.CanvasTexture(c);
}

// Atlas cu toate firmele (o singură textură și un singur material = un singur draw call)
// Celule: [u0, v0, u1, v1] în pixeli pe un canvas 1024 × 512.
const SIGN_CELLS = {
  hotel: [0, 0, 512, 96],
  left: [512, 0, 1024, 96],
  right: [0, 96, 1024, 192],
  firewall: [0, 192, 1024, 512]
};

function makeSignAtlas() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 512);
  function plate([x0, y0, x1, y1], text, opts = {}) {
    const w = x1 - x0;
    const h = y1 - y0;
    ctx.fillStyle = opts.bg || '#1b1815';
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = opts.border || '#c9a45c';
    ctx.lineWidth = 5;
    ctx.strokeRect(x0 + 6, y0 + 6, w - 12, h - 12);
    let size = opts.size || 52;
    ctx.font = `bold ${size}px Georgia, serif`;
    while (ctx.measureText(text).width > w - 50 && size > 12) {
      size -= 2;
      ctx.font = `bold ${size}px Georgia, serif`;
    }
    ctx.fillStyle = opts.fg || '#e8c87b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x0 + w / 2, y0 + h / 2 + 2);
  }
  // Firmele de la parter, după fotografia din 1918 (ca8d2d50) și cartea poștală c6fbdefc
  plate(SIGN_CELLS.hotel, 'HOTEL BRISTOL', { size: 62 });
  plate(SIGN_CELLS.left, 'BRASERIA ITALIANĂ', { size: 52, bg: '#2a2219' });
  plate(SIGN_CELLS.right, 'COFETĂRIA „PRINCIPELE MIHAI”', { size: 58, bg: '#f0e6cf', fg: '#5a2a1e', border: '#5a2a1e' });
  // Reclama pictată pe calcan, în starea din anii ’20-’30 (foto 80cfb303): o bandă
  // vopsită peste un text vechi, „FRISER / sub”, iar dedesubt vechea reclamă
  // „HOTEL BRISTOL RESTAURANT”, ștearsă de vreme.
  const [fx0, fy0, fx1] = SIGN_CELLS.firewall;
  const fw = fx1 - fx0;
  ctx.fillStyle = '#2b2622';
  ctx.fillRect(fx0 + 120, fy0 + 8, fw - 240, 46);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2f2721';
  ctx.font = 'bold 74px Georgia, serif';
  ctx.fillText('FRISER', fx0 + fw / 2, fy0 + 104);
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('sub', fx0 + fw / 2, fy0 + 158);
  ctx.fillStyle = '#857257';
  ctx.font = 'bold 70px Georgia, serif';
  ctx.fillText('HOTEL BRISTOL', fx0 + fw / 2, fy0 + 222);
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('RESTAURANT', fx0 + fw / 2, fy0 + 284);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

// Un plan care folosește doar o celulă din atlas
function signGeometry(cell, w, h) {
  const g = new THREE.PlaneGeometry(w, h);
  const [x0, y0, x1, y1] = cell;
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) ? x1 / 1024 : x0 / 1024;
    const v = uv.getY(i) ? 1 - y0 / 512 : 1 - y1 / 512;
    uv.setXY(i, u, v);
  }
  return g;
}

// ── Dimensiuni ───────────────────────────────────────────────────────────────
// Corpul de la stradă: 5 axe grupate 2 + 1 + 2 (cărțile poștale 02d21210 și 6c7edd3a),
// parter înalt + 2 etaje + mansardă. În spate: o aripă lipită de calcan și o aripă
// joasă de fund, în jurul unei curți de lumină (tipul de lot vizibil în fotografia
// aeriană RADOR; pentru Bristol însuși, presupus).
const W = 16.0;            // front la Str. Domnească (x)
const D = 24.0;            // adâncimea totală a lotului construit (z)
const Z_FRONT = -D / 2;
const FRONT_D = 14.0;      // adâncimea corpului de la stradă
const Z_FB = Z_FRONT + FRONT_D; // spatele corpului de la stradă (z = +2)
const AX = [-5.7, -3.5, 0, 3.5, 5.7];       // axele ferestrelor, privite din parc (stânga → dreapta)
const AX_W = [1.15, 1.15, 2.0, 1.15, 1.15]; // fereastra din mijloc e tripartită
const GF_H = 5.0;          // parter comercial înalt (restaurant, cofetărie)
const F1_TOP = 9.6;        // Etajul I
const F2_TOP = 13.5;       // Etajul II
const EAVE = 14.2;         // cornișa principală
const RIDGE = 18.0;        // coama mansardei
const WING_X0 = -W / 2;    // aripa de pe calcan: x între -8 și -2,6
const WING_X1 = -2.6;
const WING_EAVE = 13.4;
const REAR_Z0 = Z_FRONT + D - 4.2; // aripa de fund: 4,2 m adâncime
const REAR_EAVE = 9.4;

// ── Constructorul principal ─────────────────────────────────────────────────

export function buildHotelBristolModel() {
  const root = new THREE.Group();
  root.name = 'HotelBristol';

  const windowGlassMaterials = [];

  // Cache de geometrii (aceleași cutii refolosite peste tot)
  const geoCache = new Map();
  function boxGeo(w, h, d) {
    const k = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
    return geoCache.get(k);
  }
  function box(parent, w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(boxGeo(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // ── Materiale (puține, refolosite: pagina le comasează pe material) ──
  const stuccoTex = makeStuccoTexture();
  const rustTex = makeRusticationTexture();
  const railTex = makeRailingTexture();
  railTex.repeat.set(1.7, 1);
  const awningTex = makeAwningTexture();

  // Ocru-gălbui stins, ca în cărțile poștale colorate (c6fbdefc, 6c7edd3a);
  // fotografiile din anii ’30 sunt alb-negru, deci tonul e doar plauzibil.
  const matWall = new THREE.MeshStandardMaterial({ map: stuccoTex, color: 0xd8bf92, roughness: 0.84, metalness: 0.03 });
  const matRust = new THREE.MeshStandardMaterial({ map: rustTex, color: 0xd2bb90, roughness: 0.86, metalness: 0.03 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xf1eadb, roughness: 0.72, metalness: 0.05 });
  const matPlinth = new THREE.MeshStandardMaterial({ color: 0x8e8374, roughness: 0.88, metalness: 0.05 });
  const matFirewall = new THREE.MeshStandardMaterial({ map: stuccoTex, color: 0xc4ad88, roughness: 0.95, metalness: 0.02 });
  const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x2b211b, roughness: 0.5, metalness: 0.2 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x26323c, roughness: 0.15, metalness: 0.7, emissive: new THREE.Color(0x000000), emissiveIntensity: 0 });
  windowGlassMaterials.push({ mat: matGlass, nightColor: 0xffc274, intensity: 0.9 });
  const matRoofSlate = new THREE.MeshStandardMaterial({ color: 0x4b5157, roughness: 0.62, metalness: 0.28, side: THREE.DoubleSide });
  const matZinc = new THREE.MeshStandardMaterial({ color: 0x6d747a, roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide });
  const matIron = new THREE.MeshStandardMaterial({ map: railTex, color: 0xffffff, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 });
  const matIronSolid = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.4, metalness: 0.75 });
  const matAwning = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
  const matChimney = new THREE.MeshStandardMaterial({ color: 0x9e5a45, roughness: 0.85 });
  const matSigns = new THREE.MeshStandardMaterial({ map: makeSignAtlas(), alphaTest: 0.5, roughness: 0.6, metalness: 0.05 });

  // ── 1. Corpul de la stradă + soclu ──
  const body = box(root, W, EAVE, FRONT_D, matWall, 0, EAVE / 2, Z_FRONT + FRONT_D / 2);
  body.castShadow = true;
  box(root, W + 0.12, 0.6, FRONT_D + 0.12, matPlinth, 0, 0.3, Z_FRONT + FRONT_D / 2);

  // Grupul fațadei principale: construit „din față” (x spre dreapta privitorului,
  // +z spre privitor), apoi rotit cu π ca să privească spre -Z.
  const front = new THREE.Group();
  front.rotation.y = Math.PI;
  front.position.set(0, 0, Z_FRONT);
  root.add(front);

  // ── 2. Parterul: piloni bosați, două prăvălii și intrarea hotelului la mijloc ──
  box(front, W, GF_H - 0.6, 0.16, matRust, 0, 0.6 + (GF_H - 0.6) / 2, 0.08);
  const SHOPS = [
    { x: -4.6, w: 4.0, kind: 'shop', sign: 'left' },
    { x: 0, w: 2.4, kind: 'door', sign: 'hotel' },
    { x: 4.6, w: 4.0, kind: 'shop', sign: 'right' }
  ];
  SHOPS.forEach((s) => {
    box(front, s.w + 0.24, 3.9, 0.14, matDarkWood, s.x, 0.6 + 1.95, 0.2);         // rama de lemn
    if (s.kind === 'door') {
      // Ușă dublă vitrată, supralumină în arc, ancadrament cu cheie de boltă
      box(front, 1.8, 2.75, 0.1, matGlass, s.x, 0.6 + 1.375, 0.3);
      box(front, 0.08, 2.75, 0.14, matDarkWood, s.x, 0.6 + 1.375, 0.33);
      const fan = new THREE.Mesh(new THREE.CircleGeometry(0.9, 14, 0, Math.PI), matGlass);
      fan.position.set(s.x, 3.35, 0.31);
      front.add(fan);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.12, 5, 14, Math.PI), matTrim);
      arch.position.set(s.x, 3.35, 0.3);
      front.add(arch);
      box(front, 0.34, 0.5, 0.26, matTrim, s.x, 4.42, 0.32);                        // cheia de boltă
      // Două felinare pe console de o parte și de alta a intrării (6c7edd3a, 02d21210)
      [-1, 1].forEach((sd) => {
        const lx = s.x + sd * 1.55;
        box(front, 0.06, 0.06, 0.6, matIronSolid, lx, 3.9, 0.55);
        box(front, 0.3, 0.42, 0.3, matGlass, lx, 3.62, 0.82);
        box(front, 0.36, 0.08, 0.36, matIronSolid, lx, 3.87, 0.82);
      });
      // Treapta de la intrare
      box(front, 2.6, 0.18, 0.5, matPlinth, s.x, 0.09, 0.35);
    } else {
      box(front, s.w - 0.1, 2.6, 0.1, matGlass, s.x, 0.6 + 0.4 + 1.3, 0.3);         // vitrina
      box(front, s.w - 0.1, 0.8, 0.1, matGlass, s.x, 4.05, 0.3);                    // supralumina
      box(front, s.w, 0.1, 0.14, matDarkWood, s.x, 3.6, 0.34);                      // traversa
      [-1, 1].forEach((sd) => box(front, 0.08, 2.6, 0.14, matDarkWood, s.x + sd * s.w / 6, 2.3, 0.34));
      box(front, s.w, 0.4, 0.16, matDarkWood, s.x, 0.8, 0.3);                       // parapetul vitrinei
      // Ușa prăvăliei, pe latura dinspre intrare
      box(front, 0.95, 2.6, 0.06, matDarkWood, s.x - Math.sign(s.x) * (s.w / 2 - 0.6), 2.3, 0.36);
      // Marchiză vărgată (c6fbdefc; anii ’20-’40)
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(s.w + 0.3, 2.0), matAwning);
      aw.rotation.x = -Math.PI / 2 + 0.55;
      aw.position.set(s.x, 4.05, 1.1);
      front.add(aw);
      box(front, s.w + 0.3, 0.3, 0.04, matAwning, s.x, 3.33, 1.94);                 // volanul
      box(front, s.w + 0.3, 0.06, 0.06, matIronSolid, s.x, 4.62, 0.3);              // țeava de prindere
    }
    const sg = new THREE.Mesh(signGeometry(SIGN_CELLS[s.sign], s.kind === 'door' ? 2.6 : s.w, s.kind === 'door' ? 0.5 : 0.48), matSigns);
    sg.position.set(s.x, s.kind === 'door' ? 4.75 : 4.78, s.kind === 'door' ? 0.34 : 0.32);
    front.add(sg);
  });
  // Pilonii bosați dintre deschideri
  [-7.6, -2.3, 2.3, 7.6].forEach((px) => box(front, 0.7, GF_H - 0.6, 0.12, matRust, px, 0.6 + (GF_H - 0.6) / 2, 0.22));

  // Brâul peste parter
  box(front, W + 0.3, 0.32, 0.5, matTrim, 0, GF_H + 0.16, 0.2);
  box(front, W + 0.2, 0.12, 0.38, matTrim, 0, GF_H - 0.02, 0.17);

  // ── 3. Etajele: pilaștri, ancadramente, frontoane, balcoane ──
  // Pilaștri de colț bosați și lesene între grupuri (2 + 1 + 2)
  const ph = F2_TOP - GF_H - 0.32;
  [-7.65, 7.65].forEach((px) => box(front, 0.7, ph, 0.14, matRust, px, GF_H + 0.32 + ph / 2, 0.07));
  [-1.85, 1.85].forEach((px) => box(front, 0.45, ph, 0.12, matTrim, px, GF_H + 0.32 + ph / 2, 0.06));
  // Între ferestrele perechi: panouri reliefate înguste
  [-4.6, 4.6].forEach((px) => box(front, 0.3, ph, 0.08, matTrim, px, GF_H + 0.32 + ph / 2, 0.04));

  // Fronton triunghiular și fronton curb (refolosite)
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-0.95, 0);
  pedShape.lineTo(0.95, 0);
  pedShape.lineTo(0, 0.48);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.26, bevelEnabled: false });
  const segShape = new THREE.Shape();
  segShape.moveTo(-0.95, 0);
  segShape.lineTo(0.95, 0);
  segShape.quadraticCurveTo(0, 0.9, -0.95, 0);
  const segGeo = new THREE.ExtrudeGeometry(segShape, { depth: 0.26, bevelEnabled: false, curveSegments: 8 });

  function addWindow(parent, x, yBot, w, h, opts = {}) {
    box(parent, w + 0.34, h + 0.3, 0.12, matTrim, x, yBot + h / 2, 0.06);          // ancadrament
    box(parent, w, h, 0.06, matGlass, x, yBot + h / 2, 0.14);                     // geam
    const nMull = w > 1.6 ? 2 : 1;                                                 // fereastra tripartită are 2 montanți
    for (let k = 1; k <= nMull; k++) {
      box(parent, 0.07, h * 0.72, 0.1, matDarkWood, x - w / 2 + (k * w) / (nMull + 1), yBot + h * 0.36, 0.17);
    }
    box(parent, w, 0.07, 0.1, matDarkWood, x, yBot + h * 0.73, 0.17);             // traversa (fereastră în T)
    box(parent, w + 0.5, 0.12, 0.3, matTrim, x, yBot - 0.08, 0.14);               // solbanc
    if (opts.head === 'pediment' || opts.head === 'segment') {
      box(parent, w + 0.7, 0.18, 0.3, matTrim, x, yBot + h + 0.3, 0.15);
      const p = new THREE.Mesh(opts.head === 'segment' ? segGeo : pedGeo, matTrim);
      p.scale.set((w + 0.7) / 1.9, 1, 1);
      p.position.set(x, yBot + h + 0.39, 0.02);
      parent.add(p);
      box(parent, 0.16, 0.38, 0.2, matTrim, x - w / 2 - 0.25, yBot + h + 0.06, 0.16); // console
      box(parent, 0.16, 0.38, 0.2, matTrim, x + w / 2 + 0.25, yBot + h + 0.06, 0.16);
    } else if (opts.head === 'cornice') {
      box(parent, w + 0.6, 0.2, 0.28, matTrim, x, yBot + h + 0.3, 0.14);
      box(parent, Math.min(w * 0.55, 0.9), 0.3, 0.14, matTrim, x, yBot + h + 0.12, 0.1); // cartuș
    }
    if (opts.apron) box(parent, w + 0.2, 0.5, 0.1, matTrim, x, yBot - 0.42, 0.06);  // panou sub fereastră
  }

  function addBalcony(parent, x, y, width, depth) {
    box(parent, width, 0.2, depth, matTrim, x, y, depth / 2);                     // placa de piatră
    box(parent, width + 0.1, 0.08, depth + 0.05, matTrim, x, y - 0.13, depth / 2);
    const nCons = width > 3 ? 4 : width > 2 ? 3 : 2;
    for (let k = 0; k < nCons; k++) {
      const cx = x - width / 2 + 0.25 + (k * (width - 0.5)) / (nCons - 1);
      // Console masive în volută (foarte vizibile în foto 80cfb303)
      box(parent, 0.22, 0.6, depth * 0.85, matTrim, cx, y - 0.4, depth * 0.42);
      box(parent, 0.22, 0.25, depth * 0.4, matTrim, cx, y - 0.82, depth * 0.2);
    }
    const rh = 0.95;
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(width, rh), matIron);
    fr.position.set(x, y + 0.1 + rh / 2, depth - 0.03);
    parent.add(fr);
    [-1, 1].forEach((s) => {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(depth, rh), matIron);
      side.rotation.y = Math.PI / 2;
      side.position.set(x + (s * width) / 2, y + 0.1 + rh / 2, depth / 2);
      parent.add(side);
    });
    box(parent, width + 0.04, 0.05, 0.06, matIronSolid, x, y + 0.1 + rh, depth - 0.03); // mâna curentă
  }

  AX.forEach((bx, i) => {
    const w = AX_W[i];
    // Etajul I (piano nobile): frontoane triunghiulare, la mijloc fronton curb
    addWindow(front, bx, 6.15, w, 2.55, { head: i === 2 ? 'segment' : 'pediment' });
    // Etajul II: cornișă dreaptă cu cartuș
    addWindow(front, bx, 10.3, w, 2.25, { head: 'cornice' });
  });
  // Balcoanele: câte trei pe fiecare etaj, unul pe fiecare grup de ferestre
  // (02d21210, 6c7edd3a, 80cfb303). Pe Etajul I sunt mai adânci.
  [[-4.6, 3.6], [0, 2.8], [4.6, 3.6]].forEach(([x, w]) => {
    addBalcony(front, x, 5.95, w, 1.0);
    addBalcony(front, x, 10.1, w, 0.8);
  });

  // Brâu între etaje
  box(front, W + 0.2, 0.22, 0.32, matTrim, 0, F1_TOP + 0.05, 0.14);

  // ── 4. Friza cu console și cornișa principală cu modilioane ──
  box(front, W, 0.5, 0.14, matTrim, 0, F2_TOP + 0.05, 0.07);
  for (let fx = -7.6; fx <= 7.61; fx += 0.6) box(front, 0.2, 0.34, 0.14, matTrim, fx, F2_TOP + 0.05, 0.18);
  box(front, W + 0.6, 0.18, 0.55, matTrim, 0, EAVE - 0.33, 0.27);                // arhitrava
  box(front, W + 1.0, 0.24, 0.95, matTrim, 0, EAVE - 0.06, 0.47);                // lăcrimarul
  for (let mx = -7.8; mx <= 7.81; mx += 0.52) box(front, 0.14, 0.26, 0.62, matTrim, mx, EAVE - 0.3, 0.55);
  // Cornișa se întoarce pe latura dinspre curte
  box(root, 0.5, 0.3, FRONT_D, matTrim, W / 2 + 0.05, EAVE - 0.15, Z_FRONT + FRONT_D / 2);

  // ── 5. Mansarda corpului de la stradă: profil frânt, cu lucarne în arc ──
  const insetLow = 1.4;
  const mansBreak = EAVE + 3.0;
  const prof = new THREE.Shape();
  const zA = Z_FRONT;
  const zB = Z_FB;
  prof.moveTo(zA - 0.2, EAVE);
  prof.lineTo(zA + insetLow, mansBreak);
  prof.lineTo(zA + insetLow + 2.6, RIDGE);
  prof.lineTo(zB - insetLow - 2.6, RIDGE);
  prof.lineTo(zB - insetLow, mansBreak);
  prof.lineTo(zB + 0.2, EAVE);
  prof.closePath();
  // Profilul e desenat în planul (z, y); extrudat pe x
  const roofGeo = new THREE.ExtrudeGeometry(prof, { depth: W, bevelEnabled: false });
  roofGeo.rotateY(-Math.PI / 2);
  roofGeo.translate(W / 2, 0, 0);
  const roof = new THREE.Mesh(roofGeo, matRoofSlate);
  roof.castShadow = true;
  root.add(roof);
  box(root, W, 0.12, 0.18, matZinc, 0, mansBreak + 0.04, Z_FRONT + insetLow);   // creasta de zinc
  box(root, W, 0.12, 0.18, matZinc, 0, mansBreak + 0.04, Z_FB - insetLow);
  box(root, W - 0.02, 0.06, FRONT_D - 2 * (insetLow + 2.6), matZinc, 0, RIDGE + 0.02, (zA + zB) / 2);

  // Lucarne în arc cu fleuron, câte una pe axă (80cfb303, 6c7edd3a); cea din mijloc mai lată
  const dormerHoodGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, -Math.PI / 2, Math.PI);
  dormerHoodGeo.rotateX(-Math.PI / 2);
  const dormerGlassGeo = new THREE.CircleGeometry(1, 10, 0, Math.PI);
  AX.forEach((bx, i) => {
    const s = i === 2 ? 1.3 : 1;
    const g = new THREE.Group();
    g.position.set(bx, EAVE + 0.95, Z_FRONT + insetLow * (0.95 / 3.0) - 0.15);
    box(g, 1.44 * s, 1.6, 1.2, matTrim, 0, 0.5, 0.45);
    box(g, 0.96 * s, 1.15, 0.06, matGlass, 0, 0.5, -0.17);
    box(g, 0.06, 1.15, 0.08, matDarkWood, 0, 0.5, -0.2);
    const gl = new THREE.Mesh(dormerGlassGeo, matGlass);
    gl.scale.set(0.48 * s, 0.48, 1);
    gl.rotation.y = Math.PI;
    gl.position.set(0, 1.07, -0.17);
    g.add(gl);
    const hood = new THREE.Mesh(dormerHoodGeo, matZinc);
    hood.scale.set(0.74 * s, 1.3, 0.74);
    hood.position.set(0, 1.3, 0.45);
    g.add(hood);
    box(g, 0.14, 0.45, 0.14, matTrim, 0, 2.2, -0.15);                              // fleuron
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), matTrim);
    ball.position.set(0, 2.5, -0.15);
    g.add(ball);
    root.add(g);
  });

  // ── 6. Calcanul de sud (spre vecina mai joasă), cu reclama pictată ──
  // Privit din parc, calcanul expus e în dreapta fațadei, adică pe latura -X.
  const fwShape = new THREE.Shape();
  fwShape.moveTo(zA, 0);
  fwShape.lineTo(zA + D, 0);
  fwShape.lineTo(zA + D, WING_EAVE + 1.9);                // aripa de pe calcan, cu atic
  fwShape.lineTo(zB, WING_EAVE + 1.9);
  fwShape.lineTo(zB, EAVE);
  fwShape.lineTo(zB - insetLow + 0.2, mansBreak + 0.15);
  fwShape.lineTo(zB - insetLow - 2.4, RIDGE + 0.3);
  fwShape.lineTo(zA + insetLow + 2.4, RIDGE + 0.3);
  fwShape.lineTo(zA + insetLow - 0.2, mansBreak + 0.15);
  fwShape.lineTo(zA, EAVE);
  fwShape.closePath();
  const fwGeo = new THREE.ExtrudeGeometry(fwShape, { depth: 0.35, bevelEnabled: false });
  fwGeo.rotateY(-Math.PI / 2);
  const firewall = new THREE.Mesh(fwGeo, matFirewall);
  firewall.position.set(-W / 2, 0, 0);
  root.add(firewall);
  box(root, 0.5, 0.12, D - FRONT_D, matZinc, -W / 2 - 0.1, WING_EAVE + 1.96, (zB + zA + D) / 2); // copertina aticului
  // Reclama pictată (deasupra acoperișului vecinei, cca. 9 m)
  const ad = new THREE.Mesh(signGeometry(SIGN_CELLS.firewall, 11.0, 3.45), matSigns);
  ad.rotation.y = -Math.PI / 2;
  ad.position.set(-W / 2 - 0.37, 12.0, Z_FRONT + 7.0);
  root.add(ad);

  // ── 7. Aripa de pe calcan (P + 2E) și aripa de fund (P + 1E), în jurul curții ──
  const wingW = WING_X1 - WING_X0;
  const wingD = D - FRONT_D;
  const wingCz = Z_FB + wingD / 2;
  box(root, wingW, WING_EAVE, wingD, matWall, (WING_X0 + WING_X1) / 2, WING_EAVE / 2, wingCz);
  // acoperiș într-o apă, cu panta spre curte
  const monoShape = new THREE.Shape();
  monoShape.moveTo(WING_X0, WING_EAVE + 1.8);
  monoShape.lineTo(WING_X1 + 0.5, WING_EAVE - 0.1);
  monoShape.lineTo(WING_X1 + 0.5, WING_EAVE - 0.2);
  monoShape.lineTo(WING_X0, WING_EAVE - 0.2);
  monoShape.closePath();
  const monoGeo = new THREE.ExtrudeGeometry(monoShape, { depth: wingD, bevelEnabled: false });
  monoGeo.translate(0, 0, Z_FB);
  root.add(new THREE.Mesh(monoGeo, matRoofSlate));

  const rearW = W / 2 - WING_X1;
  const rearD = Z_FRONT + D - REAR_Z0;
  const rearCx = (WING_X1 + W / 2) / 2;
  const rearCz = REAR_Z0 + rearD / 2;
  box(root, rearW, REAR_EAVE, rearD, matWall, rearCx, REAR_EAVE / 2, rearCz);
  const monoShape2 = new THREE.Shape();
  monoShape2.moveTo(Z_FRONT + D, REAR_EAVE + 1.6);
  monoShape2.lineTo(REAR_Z0 - 0.5, REAR_EAVE - 0.1);
  monoShape2.lineTo(REAR_Z0 - 0.5, REAR_EAVE - 0.2);
  monoShape2.lineTo(Z_FRONT + D, REAR_EAVE - 0.2);
  monoShape2.closePath();
  const mono2 = new THREE.ExtrudeGeometry(monoShape2, { depth: rearW, bevelEnabled: false });
  mono2.rotateY(-Math.PI / 2);
  mono2.translate(W / 2, 0, 0);
  root.add(new THREE.Mesh(mono2, matRoofSlate));

  // Curtea: pavaj, ferestre spre curte și o galerie de fier la etaje
  const courtX0 = WING_X1;
  const courtX1 = W / 2;
  const courtZ0 = Z_FB;
  const courtZ1 = REAR_Z0;
  box(root, courtX1 - courtX0, 0.08, courtZ1 - courtZ0, matPlinth, (courtX0 + courtX1) / 2, 0.04, (courtZ0 + courtZ1) / 2);
  function courtWindows(group, xs, levels, w, h) {
    xs.forEach((x) => levels.forEach((y) => {
      box(group, w, h, 0.06, matGlass, x, y + h / 2, 0.03);
      box(group, w + 0.3, 0.12, 0.22, matTrim, x, y - 0.06, 0.1);
      box(group, w + 0.24, 0.12, 0.12, matTrim, x, y + h + 0.08, 0.06);
    }));
  }
  // spatele corpului de la stradă (spre curte, normala +z)
  const fBack = new THREE.Group();
  fBack.position.set(0, 0, Z_FB);
  root.add(fBack);
  courtWindows(fBack, [-1.2, 1.4, 4.0, 6.6], [6.3, 10.4], 1.0, 2.0);
  box(fBack, 1.3, 2.6, 0.06, matDarkWood, 2.7, 1.3, 0.03);                          // ușa de serviciu
  // fața aripii dinspre curte (normala +x)
  const fWing = new THREE.Group();
  fWing.rotation.y = Math.PI / 2;
  fWing.position.set(WING_X1, 0, 0);
  root.add(fWing);
  courtWindows(fWing, [-(Z_FB + 1.8), -(Z_FB + 4.6), -(Z_FB + 7.4)], [1.4, 5.6, 9.6], 1.0, 2.0);
  // galeria de fier de pe aripă (tipică pentru curțile hotelurilor; presupusă)
  [5.0, 9.0].forEach((gy) => {
    box(root, 1.1, 0.15, wingD - 1.2, matIronSolid, WING_X1 + 0.55, gy, wingCz);
    const rail = new THREE.Mesh(new THREE.PlaneGeometry(wingD - 1.2, 0.9), matIron);
    rail.rotation.y = Math.PI / 2;
    rail.position.set(WING_X1 + 1.1, gy + 0.55, wingCz);
    root.add(rail);
  });
  // fața aripii de fund dinspre curte (normala -z)
  const fRear = new THREE.Group();
  fRear.rotation.y = Math.PI;
  fRear.position.set(0, 0, REAR_Z0);
  root.add(fRear);
  courtWindows(fRear, [-1.0, -3.6, -6.2], [1.4, 5.4], 1.0, 1.9);
  // Peretele de fund (spre vecinul din spate): orb, tencuială simplă

  // Coșuri de fum din cărămidă cu capac (vizibile în 6c7edd3a, cu tencuială roșiatică)
  [[-7.2, Z_FRONT + 4.5], [-7.2, Z_FRONT + 10.0], [-2.0, Z_FRONT + 6.0], [3.0, Z_FRONT + 8.5], [7.0, Z_FRONT + 6.0], [-5.0, Z_FB + 7.0]].forEach(([cx, cz], k) => {
    const base = k === 5 ? WING_EAVE + 1.0 : RIDGE - 0.6;
    box(root, 0.7, 2.0, 0.6, matChimney, cx, base + 1.0, cz);
    box(root, 0.86, 0.16, 0.76, matTrim, cx, base + 2.06, cz);
  });

  // Umbre pentru toate piesele
  const allMeshes = [];
  root.traverse((o) => {
    if (o.isMesh) {
      allMeshes.push(o);
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  function setNightMode(isNight) {
    windowGlassMaterials.forEach(({ mat, nightColor, intensity }) => {
      mat.emissive.setHex(isNight ? nightColor : 0x000000);
      mat.emissiveIntensity = isNight ? intensity : 0;
    });
  }
  function setWireframeMode(isWireframe) {
    allMeshes.forEach((m) => {
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => { mat.wireframe = isWireframe; });
    });
  }
  root.userData.spec = HOTEL_BRISTOL_SPEC;
  root.userData.setNightMode = setNightMode;
  root.userData.setWireframeMode = setWireframeMode;
  return root;
}

export const HOTEL_BRISTOL_SPEC = {
  id: 'hotel-bristol',
  card: 'loc-122',
  name: 'Hotel Bristol',
  name_en: 'Hotel Bristol',
  years: 'cca. 1880 – demolat',
  width_m: W,
  depth_m: D,
  height_m: RIDGE + 1.6,
  sources: [
    '../assets/images/local/hotel-bristol-02d21210.jpg',
    '../assets/images/local/hotel-bristol-6c7edd3a.jpg',
    '../assets/images/local/hotel-bristol-c6fbdefc.jpg',
    '../assets/images/local/hotel-bristol-80cfb303.jpg',
    '../assets/images/local/hotel-bristol-ca8d2d50.jpg',
    '../assets/images/local/hotel-bristol-a207b651.jpg',
    '../assets/images/local/hotel-bristol-b26dace1.jpg',
    'Fotografie aeriană oblică „Panoramă aeriană a orașului Galați”, cca. 1936-1940, Arhivele Naționale ale României, Colecția RADOR, cota BU-FD-01073-9-00857-0004, CC BY-SA 4.0 (https://memoriipesticla.ro/imagine/2276); copie de lucru: /private/tmp/claude-501/s/311973727887/scratchpad/g1930/research/rador_aerian_galati.jpg, decupaje crop_rador_A.png, crop_rador_D.png, crop_rador_park.png'
  ],
  notes: 'Documentat în cărțile poștale (1901-1907) și în fotografiile din anii ’20-’30: parter înalt cu trei deschideri (o prăvălie, intrarea hotelului cu două felinare pe console, o prăvălie), două etaje și mansardă cu lucarne în arc cu fleuron; cinci axe grupate 2 + 1 + 2, cu fereastra din mijloc mai lată; câte trei balcoane cu console masive și balustrade de fier pe fiecare etaj; cornișă cu modilioane; calcanul de sud mai înalt decât vecina joasă (Confiserie Universelle), cu reclama pictată. În fotografia 80cfb303 (anii ’20-’30) pe calcan scrie „FRISER / sub”, peste vechea reclamă „Hotel Bristol Restaurant”, ștearsă; așa e redată aici. Firmele de la parter („HOTEL BRISTOL”, „Braseria Italiană”, „Cofetăria «Principele Mihai»”) sunt luate din fotografia din 1918 (ca8d2d50) și din c6fbdefc; în 1935 pot fi fost altele. Marchizele vărgate apar în cărțile poștale colorate. Estimat: frontul de cca. 16 m (din numărul de axe, comparat cu casele Gheuca), înălțimile pe niveluri, adâncimea totală de 24 m. Curtea din spate, aripa de pe calcan (P + 2E, acoperiș într-o apă) și aripa joasă de fund sunt presupuse: cartea poștală 6c7edd3a arată un calcan foarte lung și un corp mai înalt în spate, iar fotografia aeriană RADOR arată, vizavi de parc, un bloc mare cu curte interioară, de 3 niveluri, cu un corp de colț mai înalt. Acel bloc are însă cca. 60 m pe Domnească, deci cuprinde probabil mai multe case (Gheuca, Bristol și vecinii); nu se poate spune sigur care parte e Bristolul, așa că planul curții e tipic, nu documentat. Culorile sunt alese restrâns și plauzibil: fotografiile din anii ’30 sunt alb-negru, iar cărțile poștale colorate de mână nu sunt o sursă sigură pentru culoare.'
};
