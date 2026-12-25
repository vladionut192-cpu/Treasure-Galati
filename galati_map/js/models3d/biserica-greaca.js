// Heritage Galați: model 3D procedural (erou pentru „Galați 1930”):
// Biserica Greacă „Schimbarea la Față”, str. Maior Iancu Fotea nr. 1, colț cu Str. Domnească
// Piatra de temelie 1866 · sfințită 1872 · arh. Knab · în funcțiune (card loc-5)
// Starea modelată: cea dinainte de cutremurul din noiembrie 1940, cu cele două turnuri
// de pe fațada de vest încă în picioare (așa cum se vedeau în anii ’30).
//
// Convenție (SPEC, Interfața 2): metri, Y în sus, sol la y = 0, originea în centrul
// amprentei la sol, fațada principală (intrarea, vest) privește spre -Z.
// Stil vizual aliniat cu casa-helder.js.

import * as THREE from '../../vendor/three/three.module.min.js';

// ── Dimensiuni (amprenta OSM: cca. 34 m lungime; front de vest cca. 13 m) ──
const Z_PORCH = -17.0;   // fața pridvorului
const Z_FRONT = -13.6;   // fațada de vest (turnuri + fronton)
const Z_TR0 = -4.5;      // începutul transeptului
const Z_TR1 = 4.5;
const Z_EAST = 16.4;     // fațada de est, plană, spre Str. Domnească (fără absidă ieșită:
                         // altarele sunt înscrise în corp, foto 12-biserica-greaca_11 și _15, RADOR)
const EAST_HW = 3.8;     // jumătatea lățimii travei centrale cu fronton, pe fațada de est
const NAVE_HW = 6.5;     // jumătate din lățimea navei (front 13 m)
const TR_HW = 12.5;      // jumătate din lungimea transeptului (estimată)
const TOWER_W = 3.6;
const WALL_H = 10.5;     // cornișa navei
const FRONT_EAVE = 12.4; // cornișa frontonului de vest
const FRONT_APEX = 14.4;
const TOWER_SHAFT = 15.0;
const DRUM_BASE = 12.4;
const DRUM_R = 4.2;

// ── Texturi procedurale ─────────────────────────────────────────────────────

function makeStuccoTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {           // rosturi fine de bosaj
    ctx.fillStyle = 'rgba(95,78,54,0.08)';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(80,65,45,0.04)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect((i * 73) % 256, (i * 137) % 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeParapetTexture() {
  // Parapet de piatră traforat cu rozete (ca pe balustrada navei și a turnurilor)
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1ece2';
  ctx.fillRect(0, 0, 256, 64);
  ctx.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < 256; x += 64) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + 32 + Math.cos(a) * 11, 32 + Math.sin(a) * 11, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeRoseTexture() {
  // Rozasa cvadrilobă de pe fațada de vest, cu rețea de piatră peste vitraliu închis
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const lobes = (r, off) => {
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.moveTo(128 + Math.cos(a) * off + r, 128 + Math.sin(a) * off);
      ctx.arc(128 + Math.cos(a) * off, 128 + Math.sin(a) * off, r, 0, Math.PI * 2);
    }
  };
  ctx.fillStyle = '#ece6da';
  lobes(70, 52);
  ctx.fill();
  ctx.fillStyle = '#26323d';
  lobes(58, 52);
  ctx.fill();
  ctx.strokeStyle = '#ece6da';
  ctx.lineWidth = 5;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
    ctx.stroke();
  }
  [28, 64, 96].forEach((r) => {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  return new THREE.CanvasTexture(c);
}

// ── Constructorul principal ─────────────────────────────────────────────────

export function buildBisericaGreacaModel() {
  const root = new THREE.Group();
  root.name = 'BisericaGreaca';

  const windowGlassMaterials = [];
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

  // ── Materiale ──
  const stuccoTex = makeStuccoTexture();
  const parapetTex = makeParapetTexture();
  parapetTex.repeat.set(4, 1);
  const matWall = new THREE.MeshStandardMaterial({ map: stuccoTex, color: 0xe6dfd1, roughness: 0.84, metalness: 0.03 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xf4efe5, roughness: 0.72, metalness: 0.05 });
  const matStuccoRelief = new THREE.MeshStandardMaterial({ color: 0xe0d6c4, roughness: 0.65, metalness: 0.08 });
  const matPlinth = new THREE.MeshStandardMaterial({ color: 0x8e8374, roughness: 0.88, metalness: 0.05 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x243342, roughness: 0.15, metalness: 0.75, emissive: new THREE.Color(0x000000), emissiveIntensity: 0 });
  windowGlassMaterials.push({ mat: matGlass, nightColor: 0xffc57a, intensity: 0.8 });
  const matRecess = new THREE.MeshStandardMaterial({ color: 0xbdb3a2, roughness: 0.9 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.8 });
  const matRoof = new THREE.MeshStandardMaterial({ color: 0x59636a, roughness: 0.5, metalness: 0.45, side: THREE.DoubleSide });
  const matDome = new THREE.MeshStandardMaterial({ color: 0x66727a, roughness: 0.42, metalness: 0.55, flatShading: true });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.28, metalness: 0.82 });
  const matParapet = new THREE.MeshStandardMaterial({ map: parapetTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 });
  const matRose = new THREE.MeshStandardMaterial({ map: makeRoseTexture(), transparent: true, alphaTest: 0.1, roughness: 0.4, metalness: 0.3, emissive: new THREE.Color(0x000000) });
  windowGlassMaterials.push({ mat: matRose, nightColor: 0xffb060, intensity: 0.6 });

  // Geometrii refolosite
  const archGlassGeo = new THREE.CircleGeometry(1, 12, 0, Math.PI);
  const archTrimGeo = new THREE.TorusGeometry(1, 0.09, 5, 12, Math.PI);

  // Fereastră înaltă în arc semicircular (pe un perete local cu normala +z)
  function archWindow(parent, x, yBot, w, h, opts = {}) {
    const r = w / 2;
    const mat = opts.blind ? matRecess : matGlass;
    box(parent, w, h, 0.06, mat, x, yBot + h / 2, 0.06);
    const top = new THREE.Mesh(archGlassGeo, mat);
    top.scale.set(r, r, 1);
    top.position.set(x, yBot + h, 0.06);
    parent.add(top);
    const trim = new THREE.Mesh(archTrimGeo, matTrim);
    trim.scale.set(r + 0.12, r + 0.12, 1.2);
    trim.position.set(x, yBot + h, 0.06);
    parent.add(trim);
    box(parent, 0.16, h, 0.14, matTrim, x - r - 0.1, yBot + h / 2, 0.07);
    box(parent, 0.16, h, 0.14, matTrim, x + r + 0.1, yBot + h / 2, 0.07);
    if (!opts.noSill) box(parent, w + 0.45, 0.14, 0.26, matTrim, x, yBot - 0.07, 0.12);
  }

  // Fronton triunghiular cu cornișă înclinată
  function gable(parent, halfW, rise, y0, depth, z0) {
    const s = new THREE.Shape();
    s.moveTo(-halfW, 0);
    s.lineTo(halfW, 0);
    s.lineTo(0, rise);
    s.closePath();
    const g = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), matWall);
    g.position.set(0, y0, z0);
    parent.add(g);
    const len = Math.hypot(halfW, rise) + 0.35;
    const ang = Math.atan2(rise, halfW);
    [-1, 1].forEach((sd) => {
      const c = box(parent, len, 0.32, 0.5, matTrim, (sd * halfW) / 2, y0 + rise / 2 + 0.14, z0 + depth + 0.12);
      c.rotation.z = -sd * ang;
    });
    box(parent, halfW * 2 + 0.5, 0.36, 0.55, matTrim, 0, y0 + 0.05, z0 + depth + 0.1);
  }

  // Clopotniță mică deschisă (pe vârful frontoanelor), cu cruce
  function belfry(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    box(g, 1.5, 0.5, 1.5, matTrim, 0, 0.25, 0);
    [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(([px, pz]) => box(g, 0.3, 1.5, 0.3, matWall, px, 1.25, pz));
    box(g, 1.7, 0.3, 1.7, matTrim, 0, 2.15, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.6, 4), matRoof);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(0, 2.6, 0);
    g.add(cap);
    addCross(g, 0, 2.9, 0, 0.9);
    parent.add(g);
  }

  function addCross(parent, x, y, z, s) {
    box(parent, 0.08 * s, 1.2 * s, 0.08 * s, matGold, x, y + 0.6 * s, z);
    box(parent, 0.6 * s, 0.08 * s, 0.08 * s, matGold, x, y + 0.82 * s, z);
    box(parent, 0.4 * s, 0.06 * s, 0.06 * s, matGold, x, y + 0.45 * s, z);
  }

  // Arhivoltă în relief în jurul ferestrelor înalte (nișele cu arc din foto _15)
  const archivoltGeo = new THREE.TorusGeometry(1, 0.08, 4, 12, Math.PI);
  function archivolt(parent, x, ySpring, r) {
    const a = new THREE.Mesh(archivoltGeo, matTrim);
    a.scale.set(r, r, 1.4);
    a.position.set(x, ySpring, 0.1);
    parent.add(a);
  }
  // Friză de arcade mici sub cornișă (motiv „lombard”, foto _11 și _15)
  const miniArchGeo = new THREE.TorusGeometry(0.2, 0.05, 3, 6, Math.PI);
  function lombardFrieze(parent, x0, x1, y) {
    for (let x = x0 + 0.22; x <= x1 - 0.2; x += 0.5) {
      const a = new THREE.Mesh(miniArchGeo, matTrim);
      a.position.set(x, y, 0.12);
      parent.add(a);
    }
    box(parent, x1 - x0, 0.1, 0.16, matTrim, (x0 + x1) / 2, y - 0.05, 0.1);
  }

  // Cornișă cu dinți și parapet traforat de-a lungul unui perete (local, normala +z)
  function cornice(parent, x0, x1, y, withParapet) {
    const L = x1 - x0;
    const cx = (x0 + x1) / 2;
    box(parent, L, 0.3, 0.3, matTrim, cx, y - 0.5, 0.12);
    for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.42) box(parent, 0.18, 0.18, 0.4, matTrim, x, y - 0.27, 0.18);
    box(parent, L + 0.3, 0.26, 0.7, matTrim, cx, y - 0.05, 0.28);
    if (withParapet) {
      const pp = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.8), matParapet);
      pp.position.set(cx, y + 0.48, 0.1);
      parent.add(pp);
      box(parent, L + 0.2, 0.14, 0.4, matTrim, cx, y + 0.94, 0.1);
      for (let x = x0; x <= x1 + 0.01; x += Math.max(L / Math.round(L / 3.2), 1)) box(parent, 0.4, 0.95, 0.4, matTrim, x, y + 0.45, 0.1);
    }
  }

  // ── 1. Volumele principale: nava, transeptul, corul și absida ──
  const navLen = Z_EAST - Z_FRONT;
  const nave = box(root, NAVE_HW * 2, WALL_H, navLen, matWall, 0, WALL_H / 2, (Z_FRONT + Z_EAST) / 2);
  nave.castShadow = true;
  box(root, TR_HW * 2, WALL_H, Z_TR1 - Z_TR0, matWall, 0, WALL_H / 2, (Z_TR0 + Z_TR1) / 2);
  // Soclul
  box(root, NAVE_HW * 2 + 0.3, 0.8, navLen + 0.3, matPlinth, 0, 0.4, (Z_FRONT + Z_EAST) / 2);
  box(root, TR_HW * 2 + 0.3, 0.8, Z_TR1 - Z_TR0 + 0.3, matPlinth, 0, 0.4, (Z_TR0 + Z_TR1) / 2);

  // Acoperișurile în două ape (ascunse parțial de parapete)
  function gableRoof(len, halfW, rise, y0, alongX, cx, cz) {
    const s = new THREE.Shape();
    s.moveTo(-halfW, 0);
    s.lineTo(halfW, 0);
    s.lineTo(0, rise);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    if (alongX) g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, matRoof);
    m.position.set(cx, y0, cz);
    root.add(m);
    return m;
  }
  gableRoof(Z_EAST - Z_FRONT - 4.6, NAVE_HW, 2.6, WALL_H, false, 0, (Z_FRONT + 4 + Z_EAST - 0.6) / 2);
  gableRoof(TR_HW * 2 - 0.4, (Z_TR1 - Z_TR0) / 2, 2.6, WALL_H, true, 0, 0);

  // ── 2. Fațada de vest: fronton cu rozasă, turnuri, pridvor ──
  const west = new THREE.Group();
  west.rotation.y = Math.PI;
  west.position.set(0, 0, Z_FRONT);
  root.add(west);
  const cHW = NAVE_HW - TOWER_W; // jumătatea lățimii frontonului central (2,9 m)
  box(west, cHW * 2, FRONT_EAVE, 1.0, matWall, 0, FRONT_EAVE / 2, -0.45);
  box(west, 0.3, FRONT_EAVE - 1, 0.2, matTrim, -cHW + 0.15, (FRONT_EAVE - 1) / 2 + 0.8, 0.1); // pilaștri
  box(west, 0.3, FRONT_EAVE - 1, 0.2, matTrim, cHW - 0.15, (FRONT_EAVE - 1) / 2 + 0.8, 0.1);
  gable(west, cHW + 0.2, FRONT_APEX - FRONT_EAVE, FRONT_EAVE, 1.0, -1.0);
  // Rozasa cvadrilobă (foto 1906, 12-biserica-greaca_06)
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.14, 6, 24), matTrim);
  roseRing.position.set(0, 9.4, 0.1);
  west.add(roseRing);
  const rose = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), matRose);
  rose.position.set(0, 9.4, 0.08);
  west.add(rose);
  belfry(west, 0, FRONT_APEX - 0.2, -0.5);

  // Turnurile de colț (prăbușite la cutremurul din 1940; aici în starea din anii ’30)
  function tower(sx) {
    const g = new THREE.Group();
    g.position.set(sx * (NAVE_HW - TOWER_W / 2 + 0.15), 0, -TOWER_W / 2 + 0.25);
    const shaft = box(g, TOWER_W, TOWER_SHAFT, TOWER_W, matWall, 0, TOWER_SHAFT / 2, 0);
    shaft.castShadow = true;
    box(g, TOWER_W + 0.3, 0.9, TOWER_W + 0.3, matPlinth, 0, 0.45, 0);
    // Ferestre înguste în arc pe fața de vest și pe latura exterioară
    const faces = [
      { rotY: 0, off: [0, 0, TOWER_W / 2] },
      { rotY: sx * Math.PI / 2, off: [sx * TOWER_W / 2, 0, 0] }
    ];
    faces.forEach(({ rotY, off }) => {
      const f = new THREE.Group();
      f.rotation.y = rotY;
      f.position.set(off[0], off[1], off[2]);
      archWindow(f, 0, 3.4, 0.7, 1.8);
      archWindow(f, 0, 7.6, 0.7, 1.6);
      archWindow(f, 0, 11.5, 0.7, 1.4);
      g.add(f);
    });
    // Cornișă + balustradă traforată
    box(g, TOWER_W + 0.6, 0.45, TOWER_W + 0.6, matTrim, 0, TOWER_SHAFT + 0.1, 0);
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(TOWER_W + 0.5, 0.75), matParapet);
      p.rotation.y = (k * Math.PI) / 2;
      p.position.set(Math.sin((k * Math.PI) / 2) * (TOWER_W / 2 + 0.22), TOWER_SHAFT + 0.7, Math.cos((k * Math.PI) / 2) * (TOWER_W / 2 + 0.22));
      g.add(p);
    }
    box(g, TOWER_W + 0.6, 0.12, TOWER_W + 0.6, matTrim, 0, TOWER_SHAFT + 1.1, 0);
    // Etajul octogonal cu ferestre în arc și ochi de bou
    const OCT_R = 1.45;
    const octH = 5.2;
    const oy = TOWER_SHAFT + 0.3;
    const oct = new THREE.Mesh(new THREE.CylinderGeometry(OCT_R, OCT_R, octH, 8), matWall);
    oct.rotation.y = Math.PI / 8;
    oct.position.set(0, oy + octH / 2, 0);
    g.add(oct);
    const apo = OCT_R * Math.cos(Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const f = new THREE.Group();
      f.rotation.y = (k * Math.PI) / 4;
      f.position.set(Math.sin((k * Math.PI) / 4) * apo, 0, Math.cos((k * Math.PI) / 4) * apo);
      if (k % 2 === 0) {
        box(f, 0.55, 1.5, 0.05, matDark, 0, oy + 2.0, 0.02);
        const t = new THREE.Mesh(archGlassGeo, matDark);
        t.scale.set(0.275, 0.275, 1);
        t.position.set(0, oy + 2.75, 0.02);
        f.add(t);
      }
      const oc = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 4, 10), matTrim);
      oc.position.set(0, oy + 4.3, 0.03);
      f.add(oc);
      g.add(f);
    }
    const octCor = new THREE.Mesh(new THREE.CylinderGeometry(OCT_R + 0.32, OCT_R + 0.1, 0.45, 8), matTrim);
    octCor.rotation.y = Math.PI / 8;
    octCor.position.set(0, oy + octH + 0.2, 0);
    g.add(octCor);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(OCT_R + 0.05, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), matDome);
    dome.rotation.y = Math.PI / 8;
    dome.scale.set(1, 1.05, 1);
    dome.position.set(0, oy + octH + 0.42, 0);
    g.add(dome);
    // nervurile cupolei mici (foto 1906 și _11)
    const tRib = new THREE.TorusGeometry(OCT_R + 0.08, 0.05, 3, 6, Math.PI / 2);
    for (let k = 0; k < 8; k++) {
      const rib = new THREE.Mesh(tRib, matTrim);
      rib.rotation.y = (k / 8) * Math.PI * 2;
      rib.scale.set(1, 1.05, 1);
      rib.position.set(0, oy + octH + 0.42, 0);
      g.add(rib);
    }
    const tTop = oy + octH + 0.42 + OCT_R * 1.05;
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.55, 8), matWall);
    lan.position.set(0, tTop + 0.2, 0);
    g.add(lan);
    const lanCap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), matDome);
    lanCap.position.set(0, tTop + 0.47, 0);
    g.add(lanCap);
    addCross(g, 0, tTop + 0.75, 0, 1.0);
    west.add(g);
    return g;
  }
  tower(-1);
  tower(1);

  // Pridvorul de la intrare (foto 1906): fronton, arcadă mare, ferestre laterale
  const porchD = Z_FRONT - Z_PORCH;
  const porchHW = 3.0;
  const PORCH_H = 6.2;
  box(west, porchHW * 2, PORCH_H, porchD, matWall, 0, PORCH_H / 2, porchD / 2);
  box(west, porchHW * 2 + 0.3, 0.7, porchD + 0.3, matPlinth, 0, 0.35, porchD / 2);
  const pf = new THREE.Group();
  pf.position.set(0, 0, porchD);
  west.add(pf);
  // Arcada intrării (deschidere întunecată)
  box(pf, 2.6, 3.4, 0.06, matDark, 0, 0.7 + 1.7, 0.03);
  const pArch = new THREE.Mesh(archGlassGeo, matDark);
  pArch.scale.set(1.3, 1.3, 1);
  pArch.position.set(0, 4.1, 0.03);
  pf.add(pArch);
  const pArchTrim = new THREE.Mesh(archTrimGeo, matTrim);
  pArchTrim.scale.set(1.55, 1.55, 2);
  pArchTrim.position.set(0, 4.1, 0.05);
  pf.add(pArchTrim);
  box(pf, 0.5, 3.4, 0.2, matTrim, -1.55, 0.7 + 1.7, 0.1);
  box(pf, 0.5, 3.4, 0.2, matTrim, 1.55, 0.7 + 1.7, 0.1);
  gable(pf, porchHW + 0.2, 1.7, PORCH_H, 0.3, -0.3);
  [-1, 1].forEach((sd) => {
    const f = new THREE.Group();
    f.rotation.y = sd * Math.PI / 2;
    f.position.set(sd * porchHW, 0, porchD / 2);
    archWindow(f, 0, 1.9, 0.9, 2.2);
    west.add(f);
  });
  const porchRoofS = new THREE.Shape();
  porchRoofS.moveTo(-porchHW - 0.3, 0);
  porchRoofS.lineTo(porchHW + 0.3, 0);
  porchRoofS.lineTo(0, 1.75);
  porchRoofS.closePath();
  const porchRoof = new THREE.Mesh(new THREE.ExtrudeGeometry(porchRoofS, { depth: porchD + 0.2, bevelEnabled: false }), matRoof);
  porchRoof.position.set(0, PORCH_H + 0.05, -0.2);
  west.add(porchRoof);
  // Trepte
  for (let s = 0; s < 3; s++) box(west, 3.2, 0.22, 0.45, matPlinth, 0, 0.11 + s * 0.22, porchD + 0.9 - s * 0.4);

  // ── 3. Laturile navei și ale corului: ferestre în arc, pilaștri, cornișă cu parapet ──
  [-1, 1].forEach((sd) => {
    const f = new THREE.Group();
    f.rotation.y = sd * Math.PI / 2;
    f.position.set(sd * NAVE_HW, 0, 0);
    root.add(f);
    // în grupul local, x crește spre -Z pentru sd = +1 și spre +Z pentru sd = -1
    const zl = (z) => -sd * z;
    const sideWins = [Z_FRONT + 4.6, Z_FRONT + 7.6, Z_TR1 + 2.3, Z_TR1 + 6.0, Z_TR1 + 9.7];
    sideWins.forEach((z) => {
      archWindow(f, zl(z), 3.6, 1.1, 4.0);
      archivolt(f, zl(z), 3.6 + 4.0, 0.95);
    });
    [Z_FRONT + 3.1, Z_FRONT + 6.1, Z_FRONT + 9.1, Z_TR1, Z_TR1 + 4.15, Z_TR1 + 7.85, Z_EAST - 0.3].forEach((z) => {
      box(f, 0.5, WALL_H - 1.2, 0.18, matTrim, zl(z), 0.8 + (WALL_H - 1.2) / 2, 0.09);
    });
    lombardFrieze(f, Math.min(zl(Z_TR1), zl(Z_EAST)) + 0.4, Math.max(zl(Z_TR1), zl(Z_EAST)) - 0.4, WALL_H - 0.95);
    lombardFrieze(f, Math.min(zl(Z_FRONT + TOWER_W), zl(Z_TR0)) + 0.4, Math.max(zl(Z_FRONT + TOWER_W), zl(Z_TR0)) - 0.4, WALL_H - 0.95);
    const a = zl(Z_FRONT + TOWER_W);
    const b = zl(Z_TR0);
    cornice(f, Math.min(a, b), Math.max(a, b), WALL_H, true);
    const c2 = zl(Z_TR1);
    const d2 = zl(Z_EAST);
    cornice(f, Math.min(c2, d2), Math.max(c2, d2), WALL_H, true);
  });

  // ── 4. Capetele transeptului: fronton cu arcadă oarbă, fereastră mare, clopotniță ──
  [-1, 1].forEach((sd) => {
    const f = new THREE.Group();
    f.rotation.y = sd * Math.PI / 2;
    f.position.set(sd * TR_HW, 0, 0);
    root.add(f);
    const hw = (Z_TR1 - Z_TR0) / 2;
    box(f, 0.6, WALL_H - 0.8, 0.25, matTrim, -hw + 0.3, 0.8 + (WALL_H - 0.8) / 2, 0.12);
    box(f, 0.6, WALL_H - 0.8, 0.25, matTrim, hw - 0.3, 0.8 + (WALL_H - 0.8) / 2, 0.12);
    // Rozasă mare sus și portal lateral cu fronton jos (foto 12-biserica-greaca_11 și _15:
    // brațul de nord, spre str. Iancu Fotea)
    const rr = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.2, 6, 24), matTrim);
    rr.position.set(0, 7.3, 0.12);
    f.add(rr);
    const rg = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), matRose);
    rg.position.set(0, 7.3, 0.1);
    f.add(rg);
    box(f, 1.5, 2.9, 0.06, matDark, 0, 0.8 + 1.45, 0.05);                        // ușa
    const dArch = new THREE.Mesh(archGlassGeo, matDark);
    dArch.scale.set(0.75, 0.75, 1);
    dArch.position.set(0, 3.7, 0.05);
    f.add(dArch);
    box(f, 0.3, 3.4, 0.22, matTrim, -0.95, 0.8 + 1.7, 0.1);
    box(f, 0.3, 3.4, 0.22, matTrim, 0.95, 0.8 + 1.7, 0.1);
    box(f, 2.6, 0.22, 0.4, matTrim, 0, 4.65, 0.15);
    const dpS = new THREE.Shape();                                              // frontonul portalului
    dpS.moveTo(-1.35, 0);
    dpS.lineTo(1.35, 0);
    dpS.lineTo(0, 0.7);
    dpS.closePath();
    const dp = new THREE.Mesh(new THREE.ExtrudeGeometry(dpS, { depth: 0.3, bevelEnabled: false }), matTrim);
    dp.position.set(0, 4.76, 0.02);
    f.add(dp);
    archWindow(f, -2.6, 2.6, 0.75, 2.6);
    archWindow(f, 2.6, 2.6, 0.75, 2.6);
    lombardFrieze(f, -hw + 0.6, hw - 0.6, WALL_H - 0.95);
    gable(f, hw + 0.2, 3.0, WALL_H, 0.8, -0.8);
    addCross(f, 0, WALL_H + 3.05, -0.3, 1.1);
  });
  [-1, 1].forEach((sd) => {
    // laturile de vest și de est ale brațelor transeptului
    [Z_TR0, Z_TR1].forEach((zEdge, k) => {
      const f = new THREE.Group();
      f.rotation.y = k === 0 ? Math.PI : 0;
      f.position.set(sd * (NAVE_HW + TR_HW) / 2, 0, zEdge);
      root.add(f);
      const L = TR_HW - NAVE_HW;
      archWindow(f, 0, 3.6, 1.1, 4.0);
      cornice(f, -L / 2, L / 2, WALL_H, true);
    });
  });

  // ── 5. Turla centrală: bază pătrată, tambur cu ferestre, cupolă cu nervuri, lanternă ──
  box(root, 9.0, DRUM_BASE - WALL_H + 0.4, 9.0, matWall, 0, (WALL_H + DRUM_BASE) / 2 - 0.2, 0);
  box(root, 9.4, 0.35, 9.4, matTrim, 0, DRUM_BASE, 0);
  const DRUM_H = 4.0;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(DRUM_R, DRUM_R, DRUM_H, 24), matWall);
  drum.position.set(0, DRUM_BASE + DRUM_H / 2, 0);
  drum.castShadow = true;
  root.add(drum);
  const nWin = 16;
  for (let k = 0; k < nWin; k++) {
    const a = (k / nWin) * Math.PI * 2;
    const f = new THREE.Group();
    f.rotation.y = a;
    f.position.set(Math.sin(a) * DRUM_R, 0, Math.cos(a) * DRUM_R);
    box(f, 0.62, 1.9, 0.06, matGlass, 0, DRUM_BASE + 1.75, 0.03);
    box(f, 0.2, DRUM_H - 0.4, 0.16, matTrim, 0.82, DRUM_BASE + DRUM_H / 2, 0.06);
    root.add(f);
  }
  const drumCor = new THREE.Mesh(new THREE.CylinderGeometry(DRUM_R + 0.4, DRUM_R + 0.15, 0.5, 24), matTrim);
  drumCor.position.set(0, DRUM_BASE + DRUM_H + 0.2, 0);
  root.add(drumCor);
  const mainDome = new THREE.Mesh(new THREE.SphereGeometry(DRUM_R + 0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), matDome);
  mainDome.scale.set(1, 0.92, 1);
  mainDome.position.set(0, DRUM_BASE + DRUM_H + 0.42, 0);
  mainDome.castShadow = true;
  root.add(mainDome);
  // Nervurile cupolei
  const ribGeo = new THREE.TorusGeometry(DRUM_R + 0.14, 0.07, 4, 10, Math.PI / 2);
  for (let k = 0; k < 16; k++) {
    const rib = new THREE.Mesh(ribGeo, matTrim);
    rib.rotation.y = (k / 16) * Math.PI * 2 + Math.PI / 16;
    rib.scale.set(1, 0.92, 1);
    rib.position.set(0, DRUM_BASE + DRUM_H + 0.42, 0);
    root.add(rib);
  }
  const domeTop = DRUM_BASE + DRUM_H + 0.42 + (DRUM_R + 0.1) * 0.92;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.3, 8), matDome);
  lantern.position.set(0, domeTop + 0.55, 0);
  root.add(lantern);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 8), matDome);
  spire.position.set(0, domeTop + 1.7, 0);
  root.add(spire);
  addCross(root, 0, domeTop + 2.1, 0, 1.4);

  // ── 6. Fațada de est (spre Domnească): travee centrală cu fronton, arcadă
  // în trepte sub fronton și clopotniță; două travee laterale cu parapet.
  // Trei ferestre înalte, ca în fotografia aeriană RADOR (cca. 1936-1940).
  const east = new THREE.Group();
  east.position.set(0, 0, Z_EAST);
  root.add(east);
  const EAST_H = WALL_H + 0.6;
  box(east, EAST_HW * 2, EAST_H, 0.7, matWall, 0, EAST_H / 2, 0.35);           // traveea centrală ușor ieșită
  box(east, EAST_HW * 2 + 0.3, 0.8, 1.0, matPlinth, 0, 0.4, 0.35);
  [-1, 1].forEach((sd) => box(east, 0.6, EAST_H - 0.8, 0.25, matTrim, sd * (EAST_HW - 0.3), 0.8 + (EAST_H - 0.8) / 2, 0.78));
  const eFace = new THREE.Group();
  eFace.position.set(0, 0, 0.7);
  east.add(eFace);
  archWindow(eFace, 0, 2.6, 1.5, 4.4);
  archivolt(eFace, 0, 7.0, 1.2);
  // arcada oarbă în trepte, sub fronton (foto _11 stânga și _15 stânga)
  for (let k = -2; k <= 2; k++) {
    const hk = 1.6 - Math.abs(k) * 0.35;
    archWindow(eFace, k * 1.05, 8.55, 0.6, hk, { blind: true, noSill: true });
  }
  box(eFace, EAST_HW * 2 - 0.8, 0.18, 0.3, matTrim, 0, 8.4, 0.12);
  gable(east, EAST_HW + 0.2, 3.2, EAST_H, 0.7, 0.0);
  belfry(east, 0, EAST_H + 3.0, 0.3);
  // traveele laterale (până la colțurile navei)
  [-1, 1].forEach((sd) => {
    const cx = sd * (EAST_HW + NAVE_HW) / 2;
    archWindow(east, cx, 3.4, 1.0, 3.6);
    archivolt(east, cx, 7.0, 0.85);
    const wing = new THREE.Group();
    wing.position.set(cx, 0, 0);
    east.add(wing);
    cornice(wing, -(NAVE_HW - EAST_HW) / 2, (NAVE_HW - EAST_HW) / 2, WALL_H, true);
  });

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
  root.userData.spec = BISERICA_GREACA_SPEC;
  root.userData.setNightMode = setNightMode;
  root.userData.setWireframeMode = setWireframeMode;
  return root;
}

export const BISERICA_GREACA_SPEC = {
  id: 'biserica-greaca',
  card: 'loc-5',
  name: 'Biserica Greacă „Schimbarea la Față”',
  name_en: 'Greek Church of the Transfiguration',
  years: '1866–1872 – azi (turnurile de vest prăbușite în 1940)',
  width_m: TR_HW * 2,
  depth_m: Z_EAST + 1.0 - Z_PORCH,
  height_m: 24.6,
  sources: [
    '../assets/images/pubcrawl/12-biserica-greaca_06.jpg',
    '../assets/images/pubcrawl/12-biserica-greaca_11.jpg',
    '../assets/images/pubcrawl/12-biserica-greaca_15.jpg',
    '../assets/images/pubcrawl/12-biserica-greaca_09.jpg',
    '../assets/images/pubcrawl/12-biserica-greaca_05.jpg',
    '../assets/images/pubcrawl/12-biserica-greaca_08.jpg',
    '../assets/images/Biserica-Greaca-1-845x1024-9509176cac17.jpg',
    'Fotografie aeriană oblică „Panoramă aeriană a orașului Galați”, cca. 1936-1940, Arhivele Naționale ale României, Colecția RADOR, cota BU-FD-01073-9-00857-0004, CC BY-SA 4.0 (https://memoriipesticla.ro/imagine/2276); copie de lucru: /private/tmp/claude-501/s/311973727887/scratchpad/g1930/research/rador_aerian_galati.jpg, decupaj crop_rador_A.png',
    'OpenStreetMap, way 735343093 (amprenta în cruce, cca. 34 × 29 m)'
  ],
  notes: 'Starea dinainte de cutremurul din 10 noiembrie 1940. Documentat: fațada de vest cu fronton, rozasă și clopotniță mică, pridvorul cu arcadă mare și fronton, cele două turnuri de vest cu fus pătrat, balustradă, etaj octogonal cu ferestre în arc și ochi de bou, cupole mici cu nervuri, lanternă și cruce (foto 1906, _11, _09 și fotografia aeriană RADOR, unde turnurile se văd încă, deci imaginea e dinainte de noiembrie 1940); cupola centrală cu nervuri pe tambur cu ferestre înguste (16, după _15); laturile cu ferestre înalte în nișe cu arhivoltă, pilaștri, friză de arcade mici și parapet traforat; brațele transeptului cu rozasă mare, portal cu fronton și cruce pe fronton (_11 și _15, brațul de nord, spre str. Iancu Fotea); fațada de est spre Domnească este plană, cu travee centrală cu fronton, arcadă oarbă în trepte și clopotniță, și trei ferestre înalte (_11, _15 și RADOR, unde partea de est e spre aparat și nu are absidă ieșită; cele trei altare sunt înscrise în corp). Orientare: turnurile spre vest, cu fața principală pe -Z; în scenă fațada de est e cea dinspre stradă. Estimat: înălțimile (după proporțiile din fotografii; turnurile cca. 24 m cu crucea), lungimea brațelor transeptului (simetrice, 24 m; amprenta OSM are anexe asimetrice), detaliile laturii de sud, ale fațadei de est văzute doar de departe și culorile (fotografiile sunt alb-negru; s-a păstrat o tencuială deschisă, caldă, cu ornamente mai deschise).'
};
