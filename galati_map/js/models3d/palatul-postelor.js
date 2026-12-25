// Heritage Galați: model 3D procedural (erou pentru „Galați 1930”):
// Palatul Poștelor, str. general Iacob Lahovary nr. 6 (fostă Ulița Municipală)
// Arh. Virgiliu Hălăceanu · contract 1906, recepție 1908 · în funcțiune (card loc-78)
//
// Convenție (SPEC, Interfața 2): metri, Y în sus, sol la y = 0, originea în centrul
// amprentei la sol, fațada principală (spre stradă) privește spre -Z.
// Stil vizual aliniat cu casa-helder.js (aceleași materiale de bază și aceeași logică de detaliu).

import * as THREE from '../../vendor/three/three.module.min.js';

// ── Dimensiuni: lungimea frontului și adâncimea după amprenta OSM (cca. 35 × 16 m) ──
const W = 35.0;
const D = 16.0;
const Z_FRONT = -D / 2;
const PLINTH_TOP = 3.4;  // soclul de piatră cu ferestrele parterului înalt / demisolului
const EAVE = 11.2;       // streașina cu console
const RIDGE = 14.2;      // coama acoperișului în patru ape
// Împărțirea frontului, privit din stradă (stânga → dreapta):
const HALL_X0 = -17.5;   // aripa sălii de ghișee: 6 travee mari
const HALL_X1 = 3.5;
const PAV_X0 = 3.5;      // pavilionul intrării cu fronton
const PAV_X1 = 10.5;
const WING_X1 = 17.5;    // aripa cu poarta de trăsuri (locuința dirigintelui)
const PAV_EAVE = 12.0;
const PAV_APEX = 15.3;

// ── Texturi procedurale ─────────────────────────────────────────────────────

function makeBrickTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d9cfc0';               // rostul de mortar
  ctx.fillRect(0, 0, 256, 256);
  const rows = 16;
  const rh = 256 / rows;
  const bw = 32;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw / 2);
    for (let x = -bw; x < 256 + bw; x += bw) {
      const s = 150 + ((r * 31 + x * 7) % 30);
      ctx.fillStyle = `rgb(${s + 40}, ${Math.round(s * 0.42)}, ${Math.round(s * 0.33)})`;
      ctx.fillRect(x + off + 1, r * rh + 1, bw - 2, rh - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeStoneTexture() {
  // Blocuri mari de piatră fățuită pentru soclu
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(60,50,40,0.45)';
  ctx.lineWidth = 3;
  for (let r = 0; r < 2; r++) {
    const y = r * 64;
    ctx.beginPath();
    ctx.moveTo(0, y + 1);
    ctx.lineTo(256, y + 1);
    ctx.stroke();
    for (let x = (r % 2) * 48; x < 256; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(80,70,55,0.06)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect((i * 73) % 256, (i * 137) % 128, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeMeanderTexture() {
  // Friza „à la grecque” de sub streașină (vizibilă în fotografia din anii ’50)
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe8da';
  ctx.fillRect(0, 0, 128, 32);
  ctx.strokeStyle = '#9a8f7e';
  ctx.lineWidth = 3;
  for (let x = 0; x < 128; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + 2, 28);
    ctx.lineTo(x + 2, 5);
    ctx.lineTo(x + 26, 5);
    ctx.lineTo(x + 26, 22);
    ctx.lineTo(x + 10, 22);
    ctx.lineTo(x + 10, 12);
    ctx.lineTo(x + 18, 12);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// Acoperiș în patru ape (geometrie proprie, fețe plane)
function hipRoofGeometry(w, d, h) {
  const hw = w / 2;
  const hd = d / 2;
  const rr = Math.max(hw - hd, 0); // jumătatea lungimii coamei
  const A = [-hw, 0, -hd], B = [hw, 0, -hd], C = [hw, 0, hd], Dd = [-hw, 0, hd];
  const R1 = [-rr, h, 0], R2 = [rr, h, 0];
  const tris = [
    A, R1, B, B, R1, R2,      // panta din față
    C, R2, Dd, Dd, R2, R1,    // panta din spate
    B, R2, C,                 // șold dreapta
    Dd, R1, A,                // șold stânga
    A, B, C, A, C, Dd         // fața inferioară (sofit)
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}

// ── Constructorul principal ─────────────────────────────────────────────────

export function buildPalatulPostelorModel() {
  const root = new THREE.Group();
  root.name = 'PalatulPostelor';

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
  const brickTex = makeBrickTexture();
  brickTex.repeat.set(3, 3);
  const stoneTex = makeStoneTexture();
  stoneTex.repeat.set(6, 1.5);
  const matBrick = new THREE.MeshStandardMaterial({ map: brickTex, color: 0xd88a78, roughness: 0.9, metalness: 0.02 });
  const matStone = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xe4ddcf, roughness: 0.86, metalness: 0.03 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xf3eee2, roughness: 0.72, metalness: 0.05 });
  const matStuccoRelief = matTrim; // comasat: mai puține materiale = mai puține apeluri de desenare
  const matPlinth = new THREE.MeshStandardMaterial({ color: 0x8e8374, roughness: 0.88, metalness: 0.05 });
  const matWindowFrame = new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.55, metalness: 0.1 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x243342, roughness: 0.15, metalness: 0.75, emissive: new THREE.Color(0x000000), emissiveIntensity: 0 });
  windowGlassMaterials.push({ mat: matGlass, nightColor: 0xffbe6b, intensity: 0.75 });
  const matDoor = matWindowFrame;
  const matGate = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.45, metalness: 0.6 });
  const matRoof = new THREE.MeshStandardMaterial({ color: 0x5b6266, roughness: 0.55, metalness: 0.4, side: THREE.DoubleSide });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x7a4b2a, roughness: 0.7, metalness: 0.03 });
  const matMeander = new THREE.MeshStandardMaterial({ map: makeMeanderTexture(), roughness: 0.7 });
  matMeander.map.repeat.set(W / 1.2, 1);
  const matChimney = new THREE.MeshStandardMaterial({ color: 0xa4553f, roughness: 0.85 });

  // ── 1. Volumul principal: soclu de piatră + zidărie de cărămidă aparentă ──
  const brickBody = box(root, W, EAVE - PLINTH_TOP, D, matBrick, 0, PLINTH_TOP + (EAVE - PLINTH_TOP) / 2, 0);
  brickBody.castShadow = true;
  const stoneBody = box(root, W + 0.16, PLINTH_TOP, D + 0.16, matStone, 0, PLINTH_TOP / 2, 0);
  stoneBody.castShadow = true;
  box(root, W + 0.4, 0.3, D + 0.4, matTrim, 0, PLINTH_TOP + 0.05, 0);             // brâul de piatră peste soclu
  box(root, W + 0.3, 0.45, D + 0.3, matPlinth, 0, 0.22, 0);                       // treapta de bază

  // Fațada principală, construită „din față” (x spre dreapta privitorului), rotită cu π spre -Z
  const front = new THREE.Group();
  front.rotation.y = Math.PI;
  front.position.set(0, 0, Z_FRONT);
  root.add(front);

  // Benzi albe de piatră în zidăria de cărămidă (fațada tărcată, roșu și alb)
  function addBands(parent, x0, x1, ys, zOff = 0) {
    ys.forEach((y) => box(parent, x1 - x0, 0.22, 0.05, matTrim, (x0 + x1) / 2, y, 0.025 + zOff));
  }

  // Pilaștri de colț / între travee cu blocuri alternante (lanțuri de piatră)
  const quoinLong = boxGeo(0.95, 0.5, 0.12);
  const quoinShort = boxGeo(0.7, 0.5, 0.12);
  function addQuoins(parent, x, y0, y1, zOff = 0) {
    let k = 0;
    for (let y = y0 + 0.25; y < y1; y += 0.62, k++) {
      const m = new THREE.Mesh(k % 2 ? quoinShort : quoinLong, matTrim);
      m.position.set(x, y, 0.06 + zOff);
      parent.add(m);
    }
  }

  // Fereastră cu ochiuri (tâmplărie maro, ca azi); „arched” = registru superior în arc
  const archGlassGeo = new THREE.CircleGeometry(1, 14, 0, Math.PI);
  const archTrimGeo = new THREE.TorusGeometry(1, 0.1, 5, 14, Math.PI);
  function addWindow(parent, x, yBot, w, h, opts = {}) {
    const z = opts.z || 0;
    box(parent, w + 0.18, h + 0.12, 0.08, matTrim, x, yBot + h / 2, 0.04 + z);
    box(parent, w, h, 0.06, matGlass, x, yBot + h / 2, 0.1 + z);
    const lights = opts.lights || 1;
    for (let i = 1; i < lights; i++) {
      box(parent, 0.1, h, 0.1, matWindowFrame, x - w / 2 + (i * w) / lights, yBot + h / 2, 0.13 + z);
    }
    if (opts.transom) box(parent, w, 0.08, 0.1, matWindowFrame, x, yBot + h * 0.7, 0.13 + z);
    box(parent, w + 0.4, 0.12, 0.26, matTrim, x, yBot - 0.06, 0.13 + z);           // solbanc de piatră
    if (opts.arched) {
      const r = w / 2;
      const g = new THREE.Mesh(archGlassGeo, matGlass);
      g.scale.set(r, r * (opts.archRise || 1), 1);
      g.position.set(x, yBot + h, 0.1 + z);
      parent.add(g);
      const t = new THREE.Mesh(archTrimGeo, matTrim);
      t.scale.set(r + 0.1, (r + 0.1) * (opts.archRise || 1), 1);
      t.position.set(x, yBot + h, 0.08 + z);
      parent.add(t);
      box(parent, 0.3, 0.42, 0.16, matTrim, x, yBot + h + r * (opts.archRise || 1) + 0.12, 0.08 + z); // cheie
    }
    if (opts.brickHead) {
      // Arc de descărcare din cărămidă cu cheie albă (ca la ferestrele pavilionului)
      box(parent, w + 0.5, 0.55, 0.06, matBrick, x, yBot + h + 0.32, 0.06 + z);
      box(parent, 0.34, 0.6, 0.12, matTrim, x, yBot + h + 0.32, 0.09 + z);
    }
  }

  // ── 2. Aripa sălii de ghișee (stânga): 6 travee largi ──
  const hallBays = 6;
  const hallBayW = (HALL_X1 - HALL_X0) / hallBays;
  for (let i = 0; i < hallBays; i++) {
    const bx = HALL_X0 + hallBayW * (i + 0.5);
    // Soclul: pereche de ferestre în piatră (parter înalt / demisol)
    addWindow(front, bx - 0.75, 1.0, 1.0, 1.9, { lights: 2, z: 0.08 });
    addWindow(front, bx + 0.75, 1.0, 1.0, 1.9, { lights: 2, z: 0.08 });
    // Registrul principal: fereastră triplă dreptunghiulară + fereastră triplă în arc
    addWindow(front, bx, 4.1, 2.5, 2.9, { lights: 3, transom: true });
    addWindow(front, bx, 7.75, 2.3, 1.25, { lights: 3, arched: true, archRise: 0.75 });
    box(front, 2.7, 0.2, 0.14, matTrim, bx, 7.4, 0.07);                            // ancadrament între registre
  }
  for (let i = 0; i <= hallBays; i++) {
    const px = HALL_X0 + hallBayW * i;
    addQuoins(front, px + (i === 0 ? 0.47 : 0), PLINTH_TOP + 0.2, EAVE - 0.7);
    box(front, 0.5, PLINTH_TOP - 0.45, 0.18, matStone, px + (i === 0 ? 0.3 : 0), 0.45 + (PLINTH_TOP - 0.45) / 2, 0.17); // piloni în soclu
  }
  // Benzi la cca. 0,85 m (zidăria „tărcată”); se ascund în spatele geamurilor
  const bandYs = [];
  for (let y = 3.85; y < EAVE - 0.8; y += 0.85) bandYs.push(y);
  addBands(front, HALL_X0, HALL_X1, bandYs);

  // ── 3. Pavilionul intrării cu fronton (ușor ieșit în față) ──
  const PZ = 0.55; // ieșirea în plan
  const pavW = PAV_X1 - PAV_X0;
  const pcx = (PAV_X0 + PAV_X1) / 2;
  const pav = box(front, pavW, PAV_EAVE - PLINTH_TOP, PZ, matBrick, pcx, PLINTH_TOP + (PAV_EAVE - PLINTH_TOP) / 2, PZ / 2);
  pav.castShadow = true;
  box(front, pavW + 0.1, PLINTH_TOP, PZ + 0.1, matStone, pcx, PLINTH_TOP / 2, PZ / 2 + 0.05);
  const fz = PZ; // planul fațadei pavilionului
  addQuoins(front, PAV_X0 + 0.47, PLINTH_TOP + 0.2, PAV_EAVE - 0.6, fz);
  addQuoins(front, PAV_X1 - 0.47, PLINTH_TOP + 0.2, PAV_EAVE - 0.6, fz);
  addBands(front, PAV_X0 + 0.9, PAV_X1 - 0.9, [4.3, 5.15, 6.0, 9.75, 10.6, 11.45], fz);

  // Portalul: ușă dublă cu supralumină între două coloane pe postamente
  box(front, 2.2, 3.4, 0.1, matTrim, pcx, 1.2 + 1.7, fz + 0.05);
  box(front, 1.8, 2.6, 0.08, matDoor, pcx, 1.2 + 1.3, fz + 0.12);
  box(front, 1.8, 0.7, 0.06, matGlass, pcx, 4.15, fz + 0.12);
  const colGeo = new THREE.CylinderGeometry(0.26, 0.3, 3.3, 12);
  [-1.65, 1.65].forEach((dx) => {
    box(front, 0.8, 1.1, 0.8, matTrim, pcx + dx, 1.25 + 0.55, fz + 0.55);         // postament
    const col = new THREE.Mesh(colGeo, matTrim);
    col.position.set(pcx + dx, 1.8 + 1.65 + 0.0, fz + 0.55);
    front.add(col);
    box(front, 0.7, 0.25, 0.7, matTrim, pcx + dx, 5.15, fz + 0.55);               // capitel
  });
  box(front, 4.3, 0.55, 1.2, matTrim, pcx, 5.55, fz + 0.5);                        // antablament / balcon peste portal
  // Trepte de acces
  for (let s = 0; s < 4; s++) {
    box(front, 3.0 + s * 0.0, 0.3, 0.4, matPlinth, pcx, 0.15 + s * 0.3, fz + 1.7 - s * 0.38);
  }
  // Trei ferestre la etaj, cu arce de cărămidă și chei albe
  [-1.9, 0, 1.9].forEach((dx) => {
    addWindow(front, pcx + dx, 6.9, 1.15, 2.4, { lights: 2, transom: true, brickHead: true, z: fz });
  });
  box(front, pavW - 1.0, 0.18, 0.2, matTrim, pcx, 6.6, fz + 0.1);                  // brâu-solbanc continuu

  // Cornișa și frontonul triunghiular cu cartuș
  box(front, pavW + 0.6, 0.45, 0.6, matTrim, pcx, PAV_EAVE - 0.1, fz + 0.2);
  // Fronton „cu umeri” (Secession): laturi verticale scurte, pante abrupte și vârf
  // teșit cu acroter, ca în fotografiile de azi (Palatul-Postei-1, -2)
  const GR = PAV_APEX - PAV_EAVE - 0.15;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-pavW / 2 - 0.3, 0);
  gableShape.lineTo(pavW / 2 + 0.3, 0);
  gableShape.lineTo(pavW / 2 + 0.3, 0.75);
  gableShape.lineTo(pavW / 2 - 0.25, 0.75);
  gableShape.lineTo(0.55, GR);
  gableShape.lineTo(-0.55, GR);
  gableShape.lineTo(-pavW / 2 + 0.25, 0.75);
  gableShape.lineTo(-pavW / 2 - 0.3, 0.75);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.5, bevelEnabled: false });
  const gable = new THREE.Mesh(gableGeo, matTrim);
  gable.position.set(pcx, PAV_EAVE + 0.12, fz - 0.15);
  front.add(gable);
  // Tympanon ușor retras, cu cartuș în relief
  const tymp = new THREE.Mesh(gableGeo, matStuccoRelief);
  tymp.scale.set(0.82, 0.72, 0.4);
  tymp.position.set(pcx, PAV_EAVE + 0.4, fz + 0.2);
  front.add(tymp);
  const cart = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 16), matTrim);
  cart.rotation.x = Math.PI / 2;
  cart.scale.set(1.5, 1, 0.8);
  cart.position.set(pcx, PAV_EAVE + 1.25, fz + 0.45);
  front.add(cart);
  box(front, 0.7, 0.6, 0.6, matTrim, pcx, PAV_APEX + 0.15, fz + 0.1);              // acroter
  // Acoperișul pavilionului (două ape, coama perpendiculară pe stradă)
  const pavRoofShape = new THREE.Shape();
  pavRoofShape.moveTo(-pavW / 2 - 0.25, 0);
  pavRoofShape.lineTo(pavW / 2 + 0.25, 0);
  pavRoofShape.lineTo(0, PAV_APEX - PAV_EAVE - 0.1);
  pavRoofShape.closePath();
  const pavRoofGeo = new THREE.ExtrudeGeometry(pavRoofShape, { depth: D * 0.5, bevelEnabled: false });
  const pavRoof = new THREE.Mesh(pavRoofGeo, matRoof);
  pavRoof.position.set(pcx, PAV_EAVE + 0.1, fz - 0.15 - D * 0.5);
  front.add(pavRoof);

  // ── 4. Aripa dreaptă cu poarta de trăsuri ──
  const wx0 = PAV_X1;
  const wcx = (wx0 + WING_X1) / 2;
  // Poarta cu arc în segment, în soclul de piatră
  box(front, 3.4, 3.2, 0.1, matTrim, wcx + 1.0, 1.6, 0.14);
  box(front, 3.0, 3.0, 0.08, matGate, wcx + 1.0, 1.5, 0.2);
  const gateArch = new THREE.Mesh(archTrimGeo, matTrim);
  gateArch.scale.set(1.75, 0.7, 1.4);
  gateArch.position.set(wcx + 1.0, 3.2, 0.14);
  front.add(gateArch);
  const gateTop = new THREE.Mesh(archGlassGeo, matGate);
  gateTop.scale.set(1.6, 0.6, 1);
  gateTop.position.set(wcx + 1.0, 3.0, 0.2);
  front.add(gateTop);
  addWindow(front, wx0 + 1.4, 1.1, 1.0, 1.8, { lights: 2, z: 0.08 });
  // Două registre de ferestre cu arce de cărămidă (ca la registrul aripii stângi)
  [wcx - 1.6, wcx + 1.6].forEach((x) => {
    addWindow(front, x, 4.3, 1.35, 2.3, { lights: 2, transom: true, brickHead: true });
    addWindow(front, x, 8.0, 1.35, 1.9, { lights: 2, brickHead: true });
  });
  addQuoins(front, WING_X1 - 0.47, PLINTH_TOP + 0.2, EAVE - 0.7);
  addBands(front, wx0, WING_X1, bandYs);

  // ── 5. Friza cu meandru, streașina adâncă pe console de lemn și acoperișul ──
  const frieze = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.4), matMeander);
  frieze.position.set(0, EAVE - 0.45, 0.04);
  front.add(frieze);
  box(front, W, 0.12, 0.12, matTrim, 0, EAVE - 0.2, 0.06);
  const OV = 0.95; // ieșirea streașinii
  for (let x = -W / 2 + 0.35; x <= W / 2 - 0.3; x += 0.75) {
    if (x > PAV_X0 - 0.2 && x < PAV_X1 + 0.2) continue;                            // pavilionul are cornișă proprie
    box(front, 0.14, 0.32, OV, matWood, x, EAVE - 0.05, OV / 2);                    // console de lemn
  }
  box(front, W + 2 * OV, 0.1, OV, matWood, 0, EAVE + 0.12, OV / 2);                 // sofitul streașinii (față)
  const roof = new THREE.Mesh(hipRoofGeometry(W + 2 * OV, D + 2 * OV, RIDGE - EAVE), matRoof);
  roof.position.set(0, EAVE + 0.17, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  root.add(roof);
  // Console și pe laturi / în spate (simplificat)
  box(root, OV, 0.1, D + 2 * OV, matWood, W / 2 + OV / 2, EAVE + 0.12, 0);
  box(root, OV, 0.1, D + 2 * OV, matWood, -W / 2 - OV / 2, EAVE + 0.12, 0);
  box(root, W + 2 * OV, 0.1, OV, matWood, 0, EAVE + 0.12, D / 2 + OV / 2);

  // Coșuri de fum
  // Coșurile apar ca un șir pe panta dinspre stradă în fotografia din anii ’50 (bcb161f5)
  [[-14, -1.2], [-8.5, -1.2], [-3, -1.2], [12, -1.2], [15.5, 2.0], [-12, 2.5]].forEach(([cx, cz]) => {
    box(root, 0.7, 2.2, 0.7, matChimney, cx, RIDGE - 0.3, cz);
    box(root, 0.86, 0.14, 0.86, matPlinth, cx, RIDGE + 0.85, cz);
  });

  // ── 6. Laturile și spatele: nevăzute în fotografiile vechi, doar ferestre simple ──
  const back = new THREE.Group();
  back.position.set(0, 0, D / 2);
  root.add(back);
  for (let x = -15; x <= 15; x += 3.75) {
    box(back, 1.2, 2.3, 0.08, matGlass, x, 5.6, 0.04);
    box(back, 1.2, 1.8, 0.08, matGlass, x, 8.9, 0.04);
  }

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
  root.userData.spec = PALATUL_POSTELOR_SPEC;
  root.userData.setNightMode = setNightMode;
  root.userData.setWireframeMode = setWireframeMode;
  return root;
}

export const PALATUL_POSTELOR_SPEC = {
  id: 'palatul-postelor',
  card: 'loc-78',
  name: 'Palatul Poștelor',
  name_en: 'Post Office Palace',
  years: '1906–1908 – azi',
  width_m: W,
  depth_m: D,
  height_m: PAV_APEX + 0.45,
  sources: [
    '../assets/images/local/palatul-postelor-bcb161f5.jpg',
    '../assets/images/Palatul-Postei-1-1024x711-be123cda2874.jpg',
    '../assets/images/Palatul-Postei-2-683x1024-64cbde19fa51.jpg',
    'OpenStreetMap, way 1149448658 (front cca. 35 m, adâncime cca. 16 m pe latura principală)'
  ],
  notes: 'Documentat (fotografia din anii ’50 și fotografiile de azi; fațada nu s-a schimbat esențial de la 1908): aripa sălii de ghișee cu 6 travee mari (pereche de ferestre în soclul de piatră, fereastră triplă dreptunghiulară, fereastră triplă în arc cu cheie), pavilionul intrării cu coloane pe postamente și fronton „cu umeri” (Secession) cu medalion în relief, aripa cu poarta de trăsuri cu arc în segment, zidăria tărcată din cărămidă roșie și benzi albe de piatră, lanțurile de piatră de la colțuri, friza cu meandru în trepte, streașina adâncă pe console de lemn, acoperișul în patru ape cu un șir de coșuri pe panta dinspre stradă (bcb161f5). Estimat: înălțimile exacte, adâncimea corpului (amprenta OSM e mai adâncă din cauza anexelor din spate, care nu sunt modelate), laturile și spatele, culoarea acoperișului (tablă), reliefurile frontonului (simplificate). Nu am găsit Palatul Poștei în fotografia aeriană RADOR (cca. 1936-1940): e la marginea cadrului sau în afara lui, așa că acoperișul rămâne cel din fotografiile de la sol. Nicio firmă din anii ’30 nu e documentată în sursele găsite, de aceea nu am pus inscripții. Fotografiile vechi sunt alb-negru; roșul cărămizii vine de la clădirea de azi.'
};
