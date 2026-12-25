// Heritage Galați: model 3D procedural (erou pentru „Galați 1930”):
// Hotel Bristol, Str. Domnească nr. 30/34, peste drum de Parcul Municipal (azi Parcul Eminescu)
// Ridicat cca. 1880 · Demolat (card loc-122)
//
// Convenție (SPEC, Interfața 2): metri, Y în sus, sol la y = 0, originea în centrul
// amprentei la sol, fațada principală (spre parc) privește spre -Z.
// Stil vizual aliniat cu casa-helder.js (aceleași materiale de bază, cornișe, ancadramente).

import * as THREE from '../../vendor/three/three.module.min.js';

// ── Dimensiuni (estimate din fotografii: 5 travee, P + 2E + mansardă) ───────
const W = 18.0;          // front la Str. Domnească (x)
const D = 20.0;          // adâncime (z), estimată
const Z_FRONT = -D / 2;
const BAY_X = [-7.2, -3.6, 0, 3.6, 7.2]; // axele traveelor, privite din față (stânga → dreapta)
const GF_H = 5.0;        // parter comercial înalt (restaurant, cafenele)
const F1_TOP = 9.6;      // Etajul I
const F2_TOP = 13.5;     // Etajul II
const EAVE = 14.2;       // cornișa principală
const RIDGE = 18.0;      // coama mansardei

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

function makeSignTexture(text, subtext, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (opts.transparent) {
    ctx.clearRect(0, 0, 512, 128);
  } else {
    ctx.fillStyle = opts.bg || '#1b1815';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = opts.border || '#c9a45c';
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 500, 116);
  }
  ctx.fillStyle = opts.fg || '#e8c87b';
  let size = opts.size || 54;
  ctx.font = `bold ${size}px Georgia, serif`;
  while (ctx.measureText(text).width > 470 && size > 12) {
    size -= 2;
    ctx.font = `bold ${size}px Georgia, serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, subtext ? 48 : 64);
  if (subtext) {
    ctx.font = `600 ${opts.subSize || 26}px Georgia, serif`;
    ctx.fillStyle = opts.subFg || opts.fg || '#d5ba7a';
    ctx.fillText(subtext, 256, 96);
  }
  return new THREE.CanvasTexture(c);
}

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

  // ── Materiale (aceeași familie cu Casa Helder) ──
  const stuccoTex = makeStuccoTexture();
  const rustTex = makeRusticationTexture();
  const railTex = makeRailingTexture();
  railTex.repeat.set(1.7, 1);
  const awningTex = makeAwningTexture();

  // Ocru-gălbui, ca în cărțile poștale colorate (c6fbdefc, 6c7edd3a)
  const matWall = new THREE.MeshStandardMaterial({ map: stuccoTex, color: 0xdcc08c, roughness: 0.84, metalness: 0.03 });
  const matRust = new THREE.MeshStandardMaterial({ map: rustTex, color: 0xd6bc8a, roughness: 0.86, metalness: 0.03 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xf7f2e7, roughness: 0.72, metalness: 0.05 });
  const matStuccoRelief = new THREE.MeshStandardMaterial({ color: 0xe9dcc2, roughness: 0.65, metalness: 0.08 });
  const matPlinth = new THREE.MeshStandardMaterial({ color: 0x8e8374, roughness: 0.88, metalness: 0.05 });
  const matFirewall = new THREE.MeshStandardMaterial({ color: 0xcfb48a, roughness: 0.92, metalness: 0.02 });
  const matShopWood = new THREE.MeshStandardMaterial({ color: 0x261f1b, roughness: 0.45, metalness: 0.25 });
  const matWindowFrame = new THREE.MeshStandardMaterial({ color: 0x3b2e25, roughness: 0.55, metalness: 0.15 });
  const matGlassUpper = new THREE.MeshStandardMaterial({ color: 0x243342, roughness: 0.15, metalness: 0.75, emissive: new THREE.Color(0x000000), emissiveIntensity: 0 });
  windowGlassMaterials.push({ mat: matGlassUpper, nightColor: 0xffbe6b, intensity: 0.75 });
  const matGlassShop = new THREE.MeshStandardMaterial({ color: 0x2c3840, roughness: 0.12, metalness: 0.65, emissive: new THREE.Color(0x000000), emissiveIntensity: 0 });
  windowGlassMaterials.push({ mat: matGlassShop, nightColor: 0xffd28a, intensity: 1.15 });
  const matRoofSlate = new THREE.MeshStandardMaterial({ color: 0x4a5056, roughness: 0.62, metalness: 0.28, side: THREE.DoubleSide });
  const matRoofFlat = new THREE.MeshStandardMaterial({ color: 0x3d4247, roughness: 0.7, metalness: 0.2 });
  const matZinc = new THREE.MeshStandardMaterial({ color: 0x6d747a, roughness: 0.45, metalness: 0.55 });
  const matIron = new THREE.MeshStandardMaterial({ map: railTex, color: 0xffffff, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 });
  const matIronSolid = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.4, metalness: 0.75 });
  const matAwning = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
  const matChimney = new THREE.MeshStandardMaterial({ color: 0xa4553f, roughness: 0.85 });

  // ── 1. Volumul principal + soclu ──
  const body = box(root, W, EAVE, D, matWall, 0, EAVE / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  box(root, W + 0.12, 0.6, D + 0.12, matPlinth, 0, 0.3, 0);

  // Grupul fațadei principale: construit „din față” (x spre dreapta privitorului,
  // +z spre privitor), apoi rotit cu π ca să privească spre -Z.
  const front = new THREE.Group();
  front.rotation.y = Math.PI;
  front.position.set(0, 0, Z_FRONT);
  root.add(front);

  // ── 2. Parterul: piloni bosați + vitrine de restaurant / cafenea ──
  const gfBand = box(front, W, GF_H - 0.6, 0.16, matRust, 0, 0.6 + (GF_H - 0.6) / 2, 0.08);
  gfBand.receiveShadow = true;

  const shopW = 2.55;
  BAY_X.forEach((bx, i) => {
    const isEntrance = i === 2;
    // Rama de lemn închis + vitrina
    box(front, shopW + 0.2, 3.75, 0.14, matShopWood, bx, 0.6 + 3.75 / 2, 0.2);
    if (isEntrance) {
      // Intrarea hotelului: ușă dublă vitrată + supralumină în arc
      box(front, 1.8, 2.7, 0.1, matGlassShop, bx, 0.6 + 1.35, 0.3);
      box(front, 0.08, 2.7, 0.14, matShopWood, bx, 0.6 + 1.35, 0.33);
      const fan = new THREE.Mesh(new THREE.CircleGeometry(0.9, 16, 0, Math.PI), matGlassShop);
      fan.position.set(bx, 3.3, 0.31);
      front.add(fan);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 6, 16, Math.PI), matTrim);
      arch.position.set(bx, 3.3, 0.3);
      front.add(arch);
    } else {
      box(front, shopW - 0.1, 2.55, 0.1, matGlassShop, bx, 0.6 + 0.35 + 1.275, 0.3);
      box(front, shopW - 0.1, 0.75, 0.1, matGlassShop, bx, 4.0, 0.3);       // supralumină
      box(front, shopW, 0.1, 0.14, matShopWood, bx, 3.55, 0.34);              // traversă
      box(front, 0.08, 2.55, 0.14, matShopWood, bx, 2.22, 0.34);              // montant central
      box(front, shopW, 0.35, 0.16, matShopWood, bx, 0.78, 0.3);              // parapet vitrină
    }
  });

  // Firma hotelului deasupra intrării (firma de pe fațadă e documentată pe fotografia din 1941: „…STOL”)
  const signMat = new THREE.MeshStandardMaterial({ map: makeSignTexture('HOTEL BRISTOL', null, { size: 64 }), roughness: 0.5 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.55), signMat);
  sign.position.set(0, 4.68, 0.3);
  front.add(sign);

  // Marchize vărgate peste vitrine (vizibile în fotografiile din anii ’20-’40)
  [0, 1, 3, 4].forEach((i) => {
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(shopW + 0.3, 1.9), matAwning);
    aw.rotation.x = -Math.PI / 2 + 0.55;
    aw.position.set(BAY_X[i], 4.05, 1.05);
    front.add(aw);
    box(front, shopW + 0.3, 0.28, 0.04, matAwning, BAY_X[i], 3.35, 1.86); // volanul marchizei
  });

  // Brâul peste parter
  box(front, W + 0.3, 0.32, 0.5, matTrim, 0, GF_H + 0.16, 0.2);
  box(front, W + 0.2, 0.12, 0.38, matStuccoRelief, 0, GF_H - 0.02, 0.17);

  // ── 3. Etajele: pilaștri, ancadramente, frontoane, balcoane ──
  // Pilaștri între travee (benzi ușor reliefate, albe)
  const pilX = [-9.0, -5.4, -1.8, 1.8, 5.4, 9.0];
  pilX.forEach((px) => {
    const isCorner = Math.abs(px) > 8.9;
    const pw = isCorner ? 0.7 : 0.42;
    const ph = F2_TOP - GF_H - 0.32;
    box(front, pw, ph, 0.14, isCorner ? matRust : matTrim, px === -9.0 ? px + pw / 2 : px === 9.0 ? px - pw / 2 : px, GF_H + 0.32 + ph / 2, 0.07);
  });

  // Fronton triunghiular (refolosit pentru toate ferestrele Etajului I)
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-0.95, 0);
  pedShape.lineTo(0.95, 0);
  pedShape.lineTo(0, 0.48);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.26, bevelEnabled: false });

  function addWindow(parent, x, yBot, w, h, opts = {}) {
    box(parent, w + 0.34, h + 0.3, 0.12, matTrim, x, yBot + h / 2, 0.06);          // ancadrament
    box(parent, w, h, 0.06, matGlassUpper, x, yBot + h / 2, 0.14);                // geam
    box(parent, 0.06, h * 0.7, 0.1, matWindowFrame, x, yBot + h * 0.35, 0.17);    // montant
    box(parent, w, 0.07, 0.1, matWindowFrame, x, yBot + h * 0.72, 0.17);          // traversă (fereastră în T)
    box(parent, w + 0.5, 0.12, 0.3, matTrim, x, yBot - 0.08, 0.14);               // solbanc
    if (opts.head === 'pediment') {
      box(parent, w + 0.7, 0.18, 0.3, matTrim, x, yBot + h + 0.3, 0.15);
      const p = new THREE.Mesh(pedGeo, matTrim);
      p.scale.set((w + 0.7) / 1.9, 1, 1);
      p.position.set(x, yBot + h + 0.39, 0.02);
      parent.add(p);
      box(parent, 0.16, 0.36, 0.2, matStuccoRelief, x - w / 2 - 0.25, yBot + h + 0.08, 0.16); // console
      box(parent, 0.16, 0.36, 0.2, matStuccoRelief, x + w / 2 + 0.25, yBot + h + 0.08, 0.16);
    } else if (opts.head === 'cornice') {
      box(parent, w + 0.6, 0.2, 0.28, matTrim, x, yBot + h + 0.3, 0.14);
      box(parent, w * 0.55, 0.26, 0.14, matStuccoRelief, x, yBot + h + 0.12, 0.1); // cartuș
    }
    if (opts.apron) {
      box(parent, w + 0.2, 0.55, 0.12, matStuccoRelief, x, yBot - 0.45, 0.07);   // panou sub fereastră
    }
  }

  function addBalcony(parent, x, y, width, depth) {
    box(parent, width, 0.2, depth, matTrim, x, y, depth / 2);                     // placa de piatră
    box(parent, width + 0.1, 0.08, depth + 0.05, matStuccoRelief, x, y - 0.13, depth / 2);
    const nCons = width > 2 ? 3 : 2;
    for (let k = 0; k < nCons; k++) {
      const cx = x - width / 2 + 0.25 + (k * (width - 0.5)) / (nCons - 1);
      box(parent, 0.2, 0.5, depth * 0.8, matStuccoRelief, cx, y - 0.35, depth * 0.4); // console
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

  const winW = 1.3;
  BAY_X.forEach((bx, i) => {
    // Etajul I: ferestre înalte cu fronton triunghiular pe console (piano nobile)
    addWindow(front, bx, 6.15, winW, 2.5, { head: 'pediment' });
    // Etajul II: ferestre cu cornișă dreaptă și cartuș
    addWindow(front, bx, 10.25, winW, 2.25, { head: 'cornice', apron: i !== 1 && i !== 3 });
  });
  // Balcoane: Etajul I pe traveele 1, 3 și 5; Etajul II pe traveele 2 și 4
  // (poziție aproximativă, după cărțile poștale c6fbdefc și 6c7edd3a)
  [0, 2, 4].forEach((i) => addBalcony(front, BAY_X[i], 5.95, i === 2 ? 2.6 : 2.0, 0.95));
  [1, 3].forEach((i) => addBalcony(front, BAY_X[i], 10.05, 2.0, 0.8));

  // Brâu între etaje
  box(front, W + 0.2, 0.22, 0.32, matTrim, 0, F1_TOP + 0.05, 0.14);

  // ── 4. Friza și cornișa principală cu modilioane ──
  box(front, W, 0.5, 0.14, matStuccoRelief, 0, F2_TOP + 0.05, 0.07);             // friza
  for (let fx = -8.6; fx <= 8.61; fx += 0.6) {
    box(front, 0.22, 0.22, 0.12, matTrim, fx, F2_TOP + 0.05, 0.17);              // rozete în friză
  }
  box(front, W + 0.6, 0.18, 0.55, matTrim, 0, EAVE - 0.33, 0.27);                // arhitravă
  box(front, W + 1.0, 0.24, 0.95, matTrim, 0, EAVE - 0.06, 0.47);                // lăcrimar
  for (let mx = -8.8; mx <= 8.81; mx += 0.55) {
    box(front, 0.14, 0.26, 0.62, matTrim, mx, EAVE - 0.3, 0.55);                 // modilioane
  }
  // Cornișa se întoarce pe laturi și în spate (simplificat)
  box(root, 0.6, 0.3, D, matTrim, W / 2 + 0.1, EAVE - 0.15, 0);
  box(root, 0.6, 0.3, D, matTrim, -W / 2 - 0.1, EAVE - 0.15, 0);
  box(root, W + 0.6, 0.3, 0.6, matTrim, 0, EAVE - 0.15, D / 2 + 0.1);

  // ── 5. Mansarda: profil frânt extrudat pe toată lățimea ──
  const insetLow = 1.4;  // retragerea pantei abrupte
  const mansBreak = EAVE + 3.0;
  const prof = new THREE.Shape();
  const hd = D / 2;
  prof.moveTo(-hd - 0.2, EAVE);
  prof.lineTo(-hd + insetLow, mansBreak);
  prof.lineTo(-hd + insetLow + 3.2, RIDGE);
  prof.lineTo(hd - insetLow - 3.2, RIDGE);
  prof.lineTo(hd - insetLow, mansBreak);
  prof.lineTo(hd + 0.2, EAVE);
  prof.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(prof, { depth: W, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-W / 2, 0, 0);
  const roof = new THREE.Mesh(roofGeo, matRoofSlate);
  roof.castShadow = true;
  roof.receiveShadow = true;
  root.add(roof);
  // Creasta de zinc la frângerea pantei (pe fațadă)
  box(root, W, 0.12, 0.18, matZinc, 0, mansBreak + 0.04, Z_FRONT + insetLow);
  box(root, W, 0.1, 0.1, matZinc, 0, EAVE + 0.06, Z_FRONT - 0.15);

  // Lucarne cu arc semicircular, câte una pe travee (vizibile în foto 80cfb303 și 6c7edd3a)
  const dormerArchGeo = new THREE.CylinderGeometry(0.72, 0.72, 1.3, 12, 1, false, -Math.PI / 2, Math.PI);
  dormerArchGeo.rotateX(-Math.PI / 2); // semicilindru culcat, cu axa pe z
  const dormerGlassGeo = new THREE.CircleGeometry(0.48, 12, 0, Math.PI);
  BAY_X.forEach((bx) => {
    const g = new THREE.Group();
    g.position.set(bx, EAVE + 0.95, Z_FRONT + insetLow * (0.95 / 3.0) - 0.15);
    box(g, 1.44, 1.6, 1.2, matTrim, 0, 0.5, 0.45);                                // obrazul lucarnei
    box(g, 0.96, 1.15, 0.06, matGlassUpper, 0, 0.5, -0.17);
    box(g, 0.06, 1.15, 0.08, matWindowFrame, 0, 0.5, -0.2);
    const gl = new THREE.Mesh(dormerGlassGeo, matGlassUpper);
    gl.rotation.y = Math.PI;
    gl.position.set(0, 1.07, -0.17);
    g.add(gl);
    const hood = new THREE.Mesh(dormerArchGeo, matZinc);                          // acoperișul în boltă
    hood.position.set(0, 1.3, 0.45);
    g.add(hood);
    box(g, 0.14, 0.4, 0.14, matTrim, 0, 2.15, -0.15);                              // fleuron
    root.add(g);
  });

  // Acoperiș terasă (zinc) peste partea plată dintre pante
  box(root, W - 0.02, 0.06, D - 2 * (insetLow + 3.2), matRoofFlat, 0, RIDGE + 0.02, 0);

  // Coșuri de fum din cărămidă (cu capace) pe coamă
  [[-6.5, -2.5], [-1.5, 3.0], [4.5, -2.5], [7.5, 4.0]].forEach(([cx, cz]) => {
    const ch = box(root, 0.6, 1.6, 0.6, matChimney, cx, RIDGE + 0.8, cz);
    ch.castShadow = true;
    box(root, 0.74, 0.14, 0.74, matPlinth, cx, RIDGE + 1.65, cz);
  });

  // ── 6. Calcanul din dreapta (spre Confiserie Universelle, mai joasă), cu reclama pictată ──
  // Privit din parc, calcanul expus e în dreapta fațadei, adică pe latura -X.
  const fwShape = new THREE.Shape();
  fwShape.moveTo(-hd, 0);
  fwShape.lineTo(hd, 0);
  fwShape.lineTo(hd, EAVE);
  fwShape.lineTo(hd - insetLow + 0.2, mansBreak + 0.15);
  fwShape.lineTo(hd - insetLow - 3.0, RIDGE + 0.3);
  fwShape.lineTo(-hd + insetLow + 3.0, RIDGE + 0.3);
  fwShape.lineTo(-hd + insetLow - 0.2, mansBreak + 0.15);
  fwShape.lineTo(-hd, EAVE);
  fwShape.closePath();
  const fwGeo = new THREE.ExtrudeGeometry(fwShape, { depth: 0.35, bevelEnabled: false });
  fwGeo.rotateY(Math.PI / 2);
  const firewall = new THREE.Mesh(fwGeo, matFirewall);
  firewall.position.set(-W / 2 - 0.35, 0, 0);
  firewall.castShadow = true;
  root.add(firewall);
  // Reclama pictată pe calcan („HOTEL BRISTOL RESTAURANT”, cf. cartea poștală 6c7edd3a)
  const adMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('HOTEL BRISTOL', 'RESTAURANT', { transparent: true, fg: '#3a2d22', size: 66, subSize: 34 }),
    transparent: true,
    roughness: 0.95
  });
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), adMat);
  ad.rotation.y = -Math.PI / 2;
  ad.position.set(-W / 2 - 0.37, 11.2, -3.0);
  root.add(ad);

  // ── 7. Latura +X (lipită de casele Gheuca) și spatele: nevăzute în fotografii, simplificate ──
  const back = new THREE.Group();
  back.position.set(0, 0, D / 2);
  root.add(back);
  [-6, -2, 2, 6].forEach((bx) => {
    [6.4, 10.4].forEach((wy) => {
      box(back, 1.1, 2.0, 0.08, matGlassUpper, bx, wy + 1.0, 0.04);
      box(back, 1.4, 0.12, 0.2, matTrim, bx, wy - 0.06, 0.1);
    });
  });

  // Umbre pentru toate piesele mari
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
  depth_m: D + 0.35,
  height_m: RIDGE + 1.8,
  sources: [
    '../assets/images/local/hotel-bristol-c6fbdefc.jpg',
    '../assets/images/local/hotel-bristol-6c7edd3a.jpg',
    '../assets/images/local/hotel-bristol-80cfb303.jpg',
    '../assets/images/local/hotel-bristol-a207b651.jpg',
    '../assets/images/local/hotel-bristol-b26dace1.jpg'
  ],
  notes: 'Documentat în fotografii: regimul parter înalt + 2 etaje + mansardă cu lucarne în arc, 5 travee spre parc, frontoane triunghiulare la Etajul I, balcoane cu console și balustrade de fier, cornișă cu modilioane, calcanul din dreapta mai înalt decât vecina, cu reclama pictată „Hotel Bristol Restaurant”, marchizele vărgate de la parter. Estimat: lățimea (cca. 18 m, din numărul de travee), adâncimea (cca. 20 m, nu apare în nicio imagine), înălțimile pe niveluri, poziția exactă a balcoanelor, culoarea ocru (după cărțile poștale colorate, nu după o sursă scrisă). Spatele și latura lipită de casele Gheuca nu se văd în fotografii și sunt modelate simplu.'
};
