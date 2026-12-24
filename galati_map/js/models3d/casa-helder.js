// Heritage Galați — Model 3D procedural de înaltă fidelitate:
// Casa & Bijuteria „Helder” (Str. Domnească nr. 14, colț cu Str. Fraternității / Piața Regală)
// Ridicată cca. 1900 · Distrusă în noaptea de 24–25 august 1944 (loc-229)

import * as THREE from '../../vendor/three/three.module.min.js';

// ── Texturi procedurale pe Canvas (zero dependențe externe, CSP-safe) ──────

function makeStuccoTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ece1cc';
  ctx.fillRect(0, 0, 512, 512);

  // Bosaje orizontale fine (nuturi în tencuială)
  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = 'rgba(95, 78, 54, 0.14)';
    ctx.fillRect(0, y, 512, 2);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.35)';
    ctx.fillRect(0, y + 2, 512, 1);
  }

  // Granulație subtilă de tencuială de epocă
  for (let i = 0; i < 4000; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillStyle = i % 2 ? 'rgba(80,65,45,0.035)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeCobbleTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#58534c';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 10;
  const rh = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + offset;
      const y = r * rh;
      const shade = 78 + ((r * 7 + col * 13) % 26);
      ctx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 7})`;
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      ctx.strokeStyle = 'rgba(28, 25, 22, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function makeAwningTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f3ead8' : '#8e2c24';
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeSignTexture(text, subtext, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = opts.bg || '#1b1815';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = opts.border || '#c9a45c';
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = opts.fg || '#e8c87b';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, subtext ? 50 : 64);

  if (subtext) {
    ctx.font = '600 20px Georgia, serif';
    ctx.fillStyle = opts.subFg || '#d5ba7a';
    ctx.fillText(subtext, 256, 94);
  }

  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function makeClockFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 512, 512);

  // Ramă exterioară aurită / bronz
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fillStyle = '#f8f2e4';
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#b9934c';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 218, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2a241e';
  ctx.stroke();

  // Gradații minute
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const r1 = i % 5 === 0 ? 196 : 206;
    const r2 = 215;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(ang) * r1, 256 + Math.sin(ang) * r1);
    ctx.lineTo(256 + Math.cos(ang) * r2, 256 + Math.sin(ang) * r2);
    ctx.lineWidth = i % 5 === 0 ? 5 : 2;
    ctx.strokeStyle = '#1d1915';
    ctx.stroke();
  }

  // Cifre romane
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#181512';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const r = 164;
    ctx.fillText(numerals[i], 256 + Math.cos(ang) * r, 256 + Math.sin(ang) * r);
  }

  // Inscripție fină în cadran
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillStyle = '#5a4b38';
  ctx.fillText('M. HELDER · WIEN', 256, 315);

  return new THREE.CanvasTexture(c);
}

// ── Constructorul principal al scenei Casa Helder ──────────────────────────

export function buildCasaHelderModel() {
  const root = new THREE.Group();
  root.name = 'CasaHelder';

  const nightMaterials = [];
  const windowGlassMaterials = [];
  const lampLights = [];

  // Materiale partajate
  const stuccoTex = makeStuccoTexture();
  const cobbleTex = makeCobbleTexture();
  const awningTex = makeAwningTexture();

  const matWall = new THREE.MeshStandardMaterial({
    map: stuccoTex,
    color: 0xf0e6d2,
    roughness: 0.82,
    metalness: 0.04
  });

  const matTrim = new THREE.MeshStandardMaterial({
    color: 0xf7f2e7,
    roughness: 0.72,
    metalness: 0.05
  });

  const matStuccoRelief = new THREE.MeshStandardMaterial({
    color: 0xe7dac2,
    roughness: 0.65,
    metalness: 0.08
  });

  const matPlinth = new THREE.MeshStandardMaterial({
    color: 0x8e8374,
    roughness: 0.88,
    metalness: 0.05
  });

  const matShopWood = new THREE.MeshStandardMaterial({
    color: 0x261f1b,
    roughness: 0.45,
    metalness: 0.25
  });

  const matWindowFrame = new THREE.MeshStandardMaterial({
    color: 0x3b2e25,
    roughness: 0.55,
    metalness: 0.15
  });

  const matGlassUpper = new THREE.MeshStandardMaterial({
    color: 0x243342,
    roughness: 0.15,
    metalness: 0.75,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0
  });
  windowGlassMaterials.push({ mat: matGlassUpper, nightColor: 0xffbe6b, intensity: 0.75 });

  const matGlassShop = new THREE.MeshStandardMaterial({
    color: 0x2c3840,
    roughness: 0.12,
    metalness: 0.65,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0
  });
  windowGlassMaterials.push({ mat: matGlassShop, nightColor: 0xffd28a, intensity: 1.15 });

  const matRoofSlate = new THREE.MeshStandardMaterial({
    color: 0x363b40,
    roughness: 0.62,
    metalness: 0.28
  });

  const matDomeCopper = new THREE.MeshStandardMaterial({
    color: 0x2d3538,
    roughness: 0.42,
    metalness: 0.52
  });

  const matGold = new THREE.MeshStandardMaterial({
    color: 0xd8b15a,
    roughness: 0.28,
    metalness: 0.82
  });

  const matIron = new THREE.MeshStandardMaterial({
    color: 0x1e2022,
    roughness: 0.4,
    metalness: 0.75
  });

  const matAwning = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.85,
    metalness: 0.02,
    side: THREE.DoubleSide
  });

  const matLilienfeldWall = new THREE.MeshStandardMaterial({
    color: 0xf4eee1,
    roughness: 0.85
  });

  const matNeighborWall = new THREE.MeshStandardMaterial({
    color: 0xe3d6be,
    roughness: 0.86
  });

  // ── 1. Piedestal urban: Caldarâm Piața Regală × Str. Domnească + Trotuar ──
  const baseGroup = new THREE.Group();
  const cobbleBase = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.45, 28),
    new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 })
  );
  cobbleBase.position.set(1, -0.225, 1);
  cobbleBase.receiveShadow = true;
  baseGroup.add(cobbleBase);

  // Ramă de machetă arhitecturală
  const plinthRim = new THREE.Mesh(
    new THREE.BoxGeometry(34.4, 0.36, 28.4),
    new THREE.MeshStandardMaterial({ color: 0x2b221a, roughness: 0.7 })
  );
  plinthRim.position.set(1, -0.24, 1);
  baseGroup.add(plinthRim);

  // Trotuarul de piatră care urmărește colțul clădirii
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xb8afa0, roughness: 0.82 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8c8375, roughness: 0.78 });

  const swMain = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.18, 17.5), sidewalkMat);
  swMain.position.set(1.5, 0.09, -2.2);
  swMain.receiveShadow = true;
  baseGroup.add(swMain);

  const curbFront = new THREE.Mesh(new THREE.BoxGeometry(27.7, 0.2, 0.22), curbMat);
  curbFront.position.set(1.5, 0.1, 6.55);
  baseGroup.add(curbFront);

  root.add(baseGroup);

  // ── Helper: fereastră detaliată pentru Etajul I și Etajul II ──────────────
  function createFacadeBay({ isCorner = false, width = 1.65 } = {}) {
    const bay = new THREE.Group();

    // Parter: vitrină sau zidărie
    // Etajul I (y = 4.2 .. 7.6)
    const w1H = 2.35;
    const w1W = width * 0.68;

    // Ancadrament Etaj I
    const frame1 = new THREE.Mesh(new THREE.BoxGeometry(w1W + 0.28, w1H + 0.28, 0.18), matTrim);
    frame1.position.set(0, 5.75, 0.06);
    bay.add(frame1);

    // Sticlă Etaj I
    const glass1 = new THREE.Mesh(new THREE.BoxGeometry(w1W, w1H, 0.08), matGlassUpper);
    glass1.position.set(0, 5.75, 0.12);
    bay.add(glass1);

    // Sprossen / tâmplărie în T
    const mullion1V = new THREE.Mesh(new THREE.BoxGeometry(0.06, w1H * 0.68, 0.12), matWindowFrame);
    mullion1V.position.set(0, 5.75 - w1H * 0.14, 0.14);
    bay.add(mullion1V);
    const mullion1H = new THREE.Mesh(new THREE.BoxGeometry(w1W, 0.07, 0.12), matWindowFrame);
    mullion1H.position.set(0, 5.75 + w1H * 0.2, 0.14);
    bay.add(mullion1H);

    // Parapet cu baluștri / cartuș sub fereastra Etaj I
    const apron1 = new THREE.Mesh(new THREE.BoxGeometry(w1W + 0.34, 0.62, 0.22), matStuccoRelief);
    apron1.position.set(0, 4.18, 0.08);
    bay.add(apron1);

    // Panou bogat în basorelief rococo între Etaj I și Etaj II (vizibil în foto ca8d2e79)
    const reliefPanel = new THREE.Mesh(new THREE.BoxGeometry(w1W + 0.24, 1.05, 0.22), matStuccoRelief);
    reliefPanel.position.set(0, 7.62, 0.09);
    bay.add(reliefPanel);

    // Cartuș central în basorelief + ghirlande laterale
    const cartouche = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 16), matTrim);
    cartouche.rotation.x = Math.PI / 2;
    cartouche.scale.set(1.25, 1, 0.85);
    cartouche.position.set(0, 7.62, 0.18);
    bay.add(cartouche);

    // Etajul II (y = 8.2 .. 11.4) — fereastră cu arc la partea superioară
    const w2H = 2.25;
    const frame2 = new THREE.Mesh(new THREE.BoxGeometry(w1W + 0.28, w2H + 0.22, 0.18), matTrim);
    frame2.position.set(0, 9.45, 0.06);
    bay.add(frame2);

    // Arhivolta superioară în arc mâner de coș
    const archTop = new THREE.Mesh(new THREE.CylinderGeometry(w1W * 0.56, w1W * 0.56, 0.2, 20, 1, false, 0, Math.PI), matTrim);
    archTop.rotation.x = Math.PI / 2;
    archTop.rotation.z = -Math.PI / 2;
    archTop.scale.set(0.42, 1, 1);
    archTop.position.set(0, 9.45 + w2H * 0.5, 0.08);
    bay.add(archTop);

    // Cheie de boltă (mascaron/cartuș) deasupra ferestrei Etaj II
    const keystone2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), matTrim);
    keystone2.position.set(0, 9.45 + w2H * 0.5 + 0.22, 0.14);
    bay.add(keystone2);

    const glass2 = new THREE.Mesh(new THREE.BoxGeometry(w1W, w2H, 0.08), matGlassUpper);
    glass2.position.set(0, 9.45, 0.12);
    bay.add(glass2);

    const mullion2V = new THREE.Mesh(new THREE.BoxGeometry(0.06, w2H * 0.68, 0.12), matWindowFrame);
    mullion2V.position.set(0, 9.45 - w2H * 0.14, 0.14);
    bay.add(mullion2V);
    const mullion2H = new THREE.Mesh(new THREE.BoxGeometry(w1W, 0.07, 0.12), matWindowFrame);
    mullion2H.position.set(0, 9.45 + w2H * 0.2, 0.14);
    bay.add(mullion2H);

    if (isCorner) {
      // Balconet suplimentar curbat pe bovindoul de colț
      const balc = new THREE.Mesh(new THREE.BoxGeometry(w1W + 0.48, 0.22, 0.34), matTrim);
      balc.position.set(0, 8.22, 0.16);
      bay.add(balc);
    }

    return bay;
  }

  // ── Helper: pilastru colosal cu capitel rococo și medalion în relief ─────
  function createColossalPilaster(height = 7.8) {
    const p = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, height, 0.22), matTrim);
    shaft.position.set(0, 3.8 + height / 2, 0.08);
    p.add(shaft);

    // Capitel compozit/rococo sub friză
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.32), matTrim);
    cap.position.set(0, 3.8 + height - 0.18, 0.12);
    p.add(cap);

    // Aplica verticală (cartuș rococo pe pilastru, vizibilă în foto la etajul II)
    const cart = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.28), matStuccoRelief);
    cart.position.set(0, 9.25, 0.12);
    p.add(cart);

    return p;
  }

  // ── 2. Corpul principal Casa Helder (Colț + Aripa Vestică + Aripa Domnească)
  // Coordonate locale:
  // Colțul teșit privește spre (+Z, -X) — mai exact îl orientăm cu colțul spre (0, 0, +Z)
  // Aripa Stângă (Vest, spre Piața Regală / Lilienfeld): se întinde spre -X, cu fațada spre +Z (z = 2.2)
  // Aripa Dreaptă (Est, Strada Domnească nr. 14): se întinde spre -Z, cu fațada spre +X (x = 2.2)
  // Astfel colțul exterior al clădirii este la (x = 2.2, z = 2.2), teșit la 45°!

  const WALL_H = 11.8; // Parter (0..3.8) + Etaj I (3.8..7.8) + Etaj II (7.8..11.2) + Friză/Cornișă (11.2..11.8)

  // Volumul de bază: construit cu Shape extrudat ca să aibă teșitura de colț exactă la 45°
  // Puncte în plan (x, y_shape = -z):
  // Colțul teșit între (0.6, 2.2) și (2.2, 0.6)
  // Aripa Vestică (stânga): de la x = -5.6 până la x = 0.6, fațada la z = 2.2, adâncime până la z = -4.2
  // Aripa Estică (dreapta, Str. Domnească): de la z = 0.6 până la z = -10.2, fațada la x = 2.2, adâncime până la x = -4.2
  const footprint = new THREE.Shape();
  footprint.moveTo(-5.6, -2.2);   // colț stânga-față (z = 2.2)
  footprint.lineTo(0.55, -2.2);   // început teșitură colț (x = 0.55, z = 2.2)
  footprint.lineTo(2.2, -0.55);   // sfârșit teșitură colț (x = 2.2, z = 0.55)
  footprint.lineTo(2.2, 10.2);    // capăt dreapta-spate pe Str. Domnească (x = 2.2, z = -10.2)
  footprint.lineTo(-4.2, 10.2);   // curte interioară
  footprint.lineTo(-4.2, 4.2);
  footprint.lineTo(-5.6, 4.2);    // spate aripa stângă
  footprint.closePath();

  const extrudeMain = new THREE.ExtrudeGeometry(footprint, {
    depth: WALL_H,
    bevelEnabled: false
  });
  extrudeMain.rotateX(-Math.PI / 2);
  const mainBody = new THREE.Mesh(extrudeMain, matWall);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  root.add(mainBody);

  // Soclu de piatră
  const extrudePlinth = new THREE.ExtrudeGeometry(footprint, {
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 1
  });
  extrudePlinth.rotateX(-Math.PI / 2);
  const plinthMesh = new THREE.Mesh(extrudePlinth, matPlinth);
  root.add(plinthMesh);

  // Brâu orizontal puternic profilat între Parter și Etajul I (y = 3.75)
  function addBeltCourse(y, height, overhang) {
    const beltGeo = new THREE.ExtrudeGeometry(footprint, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: overhang * 0.4,
      bevelSize: overhang,
      bevelSegments: 2
    });
    beltGeo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(beltGeo, matTrim);
    mesh.position.y = y;
    mesh.castShadow = true;
    root.add(mesh);
  }

  addBeltCourse(3.72, 0.28, 0.16);  // Cornișa peste parter
  addBeltCourse(7.92, 0.18, 0.10);  // Brâu intermediar Etaj I / II
  addBeltCourse(11.15, 0.22, 0.14); // Arhitravă sub friză
  addBeltCourse(11.65, 0.34, 0.38); // Cornișa principală cu modilioane

  // ── 3. Aripa Stângă (Flancul spre Piața Regală: 2 travee + Vitrina M. HELDER)
  // Fațada la z = 2.2, normală spre +Z, x de la -5.6 la 0.55
  const westFacade = new THREE.Group();
  westFacade.position.set(0, 0, 2.2);

  // Cele 2 travee de ferestre (ca în foto ca8d2e79: traveea de lângă colț și traveea din stânga, despărțite de un panou cu cartuș vertical)
  const bayW1 = createFacadeBay({ width: 1.7 });
  bayW1.position.set(-1.15, 0, 0);
  westFacade.add(bayW1);

  const bayW2 = createFacadeBay({ width: 1.7 });
  bayW2.position.set(-4.15, 0, 0);
  westFacade.add(bayW2);

  // Pilaștri pe fațada vestică
  [-5.35, -2.65, 0.15].forEach((px) => {
    const pil = createColossalPilaster(7.5);
    pil.position.set(px, 0, 0);
    westFacade.add(pil);
  });

  // Medaliere / cartuș rococo aplicat pe câmpul dintre cele 2 ferestre (exact ca în fotografia din 1900!)
  const wallMedallion = new THREE.Group();
  wallMedallion.position.set(-2.65, 9.35, 0.16);
  const medBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.16, 16), matTrim);
  medBase.rotation.x = Math.PI / 2;
  medBase.scale.set(0.85, 1.7, 1);
  wallMedallion.add(medBase);
  westFacade.add(wallMedallion);

  // Vitrina mare „M. HELDER” la parter (sub bayW1, x = -1.35)
  const shopHelder = new THREE.Group();
  shopHelder.position.set(-1.35, 0, 0.08);

  const shopFrame = new THREE.Mesh(new THREE.BoxGeometry(2.45, 3.45, 0.22), matShopWood);
  shopFrame.position.set(0, 1.82, 0);
  shopHelder.add(shopFrame);

  const shopGlass = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.35, 0.12), matGlassShop);
  shopGlass.position.set(0, 1.65, 0.06);
  shopHelder.add(shopGlass);

  // Interior vitrină bijuterii (expunere catifea roșie + bijuterii aurii)
  const displayShelf = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.35, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x6b1616, roughness: 0.7 })
  );
  displayShelf.position.set(0, 0.72, -0.1);
  shopHelder.add(displayShelf);

  // Firma „M. HELDER” deasupra vitrinei (exact ca în foto b84d64e0.jpg)
  const helderSignTex = makeSignTexture('M. HELDER', 'FURNIZOR AL CASEI REGALE');
  const helderSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.56, 0.26),
    new THREE.MeshStandardMaterial({ map: helderSignTex, roughness: 0.35 })
  );
  helderSign.position.set(0, 3.22, 0.04);
  shopHelder.add(helderSign);

  // Stema Regală (coroana ținută de lei) în basorelief aurit deasupra firmei
  const royalCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.14, 12), matGold);
  royalCrest.rotation.x = Math.PI / 2;
  royalCrest.position.set(0, 3.62, 0.16);
  shopHelder.add(royalCrest);

  westFacade.add(shopHelder);

  // Modilioane sub cornișa vestică + lucarne oculus în friză
  for (let mx = -5.4; mx <= 0.4; mx += 0.38) {
    const mod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.28), matTrim);
    mod.position.set(mx, 11.55, 0.18);
    westFacade.add(mod);
  }

  root.add(westFacade);

  // ── 4. Colțul Teșit: Portalul în Arc + Bovindoul (Erker) pe 2 etaje ──────
  // Centrul teșiturii: x = 1.375, z = 1.375, orientat la +45° (spre +X, +Z)
  const cornerGroup = new THREE.Group();
  cornerGroup.position.set(1.375, 0, 1.375);
  cornerGroup.rotation.y = Math.PI / 4; // Axa +Z locală privește perpendicular pe teșitură!

  // La parter: Portalul de intrare monumental în arc semicircular
  const portalArch = new THREE.Group();
  // Montanți bosajați stânga/dreapta
  [-0.95, 0.95].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.65, 0.36), matTrim);
    pier.position.set(px, 1.825, 0.08);
    portalArch.add(pier);

    // Console baroce mari care susțin bovindoul de la Etajul I
    const consoleBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.52), matTrim);
    consoleBracket.position.set(px * 0.92, 3.48, 0.24);
    portalArch.add(consoleBracket);
  });

  // Arhivolta semicirculară a intrării
  const portalArchTop = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.16, 12, 24, Math.PI),
    matTrim
  );
  portalArchTop.position.set(0, 2.55, 0.12);
  portalArch.add(portalArchTop);

  // Cheie de boltă portal cu stucatură
  const portalKey = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.34), matTrim);
  portalKey.position.set(0, 3.32, 0.18);
  portalArch.add(portalKey);

  // Ușa dublă vitrată + supralumină în arc
  const doorRecess = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.55, 0.18), matShopWood);
  doorRecess.position.set(0, 1.35, -0.02);
  portalArch.add(doorRecess);

  const doorGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.95, 0.08), matGlassShop);
  doorGlassL.position.set(-0.34, 1.32, 0.05);
  portalArch.add(doorGlassL);

  const doorGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.95, 0.08), matGlassShop);
  doorGlassR.position.set(0.34, 1.32, 0.05);
  portalArch.add(doorGlassR);

  const fanlight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.08, 20, 1, false, 0, Math.PI),
    matGlassShop
  );
  fanlight.rotation.x = Math.PI / 2;
  fanlight.rotation.z = -Math.PI / 2;
  fanlight.position.set(0, 2.55, 0.04);
  portalArch.add(fanlight);

  // Treaptă de piatră la intrarea în bijuterie
  const doorStep = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 0.55), matPlinth);
  doorStep.position.set(0, 0.11, 0.22);
  portalArch.add(doorStep);

  // Felinare de perete la intrare (stânga/dreapta portalului)
  [-0.95, 0.95].forEach((lx) => {
    const lanternGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfff3d1,
        emissive: 0xffb84d,
        emissiveIntensity: 0.35
      })
    );
    lanternGlass.position.set(lx, 2.35, 0.36);
    portalArch.add(lanternGlass);
    windowGlassMaterials.push({ mat: lanternGlass.material, nightColor: 0xffb84d, intensity: 2.2 });
  });

  cornerGroup.add(portalArch);

  // Bovindoul (Erker) pe Etajele I și II: ieșit în consolă cu 3 fețe (centrală + 2 oblice înguste)
  const erker = new THREE.Group();
  erker.position.set(0, 0, 0.28);

  const erkerCore = new THREE.Mesh(new THREE.BoxGeometry(2.15, 7.65, 0.55), matWall);
  erkerCore.position.set(0, 7.62, -0.05);
  erkerCore.castShadow = true;
  erker.add(erkerCore);

  // Fața centrală a bovindoului
  const centerErkerBay = createFacadeBay({ isCorner: true, width: 1.55 });
  centerErkerBay.position.set(0, 0, 0.22);
  erker.add(centerErkerBay);

  // Cele 2 ferestre înguste laterale ale bovindoului (vizibile clar în foto ca8d2e79!)
  [-0.88, 0.88].forEach((sx) => {
    // Etaj I îngust
    const nw1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.25, 0.12), matGlassUpper);
    nw1.position.set(sx, 5.75, 0.22);
    erker.add(nw1);
    const nf1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.42, 0.16), matTrim);
    nf1.position.set(sx, 5.75, 0.18);
    erker.add(nf1);

    // Etaj II îngust
    const nw2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.15, 0.12), matGlassUpper);
    nw2.position.set(sx, 9.45, 0.22);
    erker.add(nw2);
    const nf2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.32, 0.16), matTrim);
    nf2.position.set(sx, 9.45, 0.18);
    erker.add(nf2);
  });

  // Cornișa superioară a bovindoului
  const erkerCornice = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.36, 0.82), matTrim);
  erkerCornice.position.set(0, 11.72, 0.12);
  erker.add(erkerCornice);

  cornerGroup.add(erker);

  // ── 5. TURNUL CU CEASUL VIENEZ (deasupra colțului teșit, y = 11.8 .. 18.8)
  const clockTower = new THREE.Group();
  clockTower.name = 'TurnulCuCeas';
  clockTower.position.set(0, 11.85, 0.15);

  // Soclul frontonului cu ceas + atic
  const towerAttic = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.75, 1.85), matTrim);
  towerAttic.position.set(0, 0.38, -0.35);
  clockTower.add(towerAttic);

  // Frontonul baroc/rococo al ceasului (timpan înalt curbiliniu)
  const gableCore = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.95, 0.55), matTrim);
  gableCore.position.set(0, 1.45, 0.18);
  clockTower.add(gableCore);

  const gableTopRound = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.56, 24), matTrim);
  gableTopRound.rotation.x = Math.PI / 2;
  gableTopRound.position.set(0, 2.35, 0.18);
  clockTower.add(gableTopRound);

  // Volute baroce laterale și urne/statuete pe umerii frontonului
  [-1.12, 1.12].forEach((vx) => {
    const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.42, 16), matStuccoRelief);
    volute.rotation.x = Math.PI / 2;
    volute.position.set(vx, 1.15, 0.16);
    clockTower.add(volute);

    // Urnă / fleuron pe postamentul lateral
    const urnBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.45, 0.34), matTrim);
    urnBase.position.set(vx * 1.02, 0.98, 0.22);
    clockTower.add(urnBase);

    const urnBody = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), matTrim);
    urnBody.scale.set(0.85, 1.35, 0.85);
    urnBody.position.set(vx * 1.02, 1.45, 0.22);
    clockTower.add(urnBody);
  });

  // Coronamentul sculptat deasupra cadranului ceasului
  const crestTop = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), matStuccoRelief);
  crestTop.scale.set(1.2, 0.9, 0.6);
  crestTop.position.set(0, 3.25, 0.28);
  clockTower.add(crestTop);

  // CADRANUL CEASULUI („mare cât o roată de car”)
  const clockFaceTex = makeClockFaceTexture();
  const matClockFace = new THREE.MeshStandardMaterial({
    map: clockFaceTex,
    roughness: 0.3,
    metalness: 0.1,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0
  });
  windowGlassMaterials.push({ mat: matClockFace, nightColor: 0xffe4a3, intensity: 0.85 });

  const clockDial = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.14, 32), matClockFace);
  clockDial.rotation.x = Math.PI / 2;
  clockDial.rotation.y = Math.PI / 2;
  clockDial.position.set(0, 1.88, 0.45);
  clockTower.add(clockDial);

  // Ramă profilată în jurul ceasului
  const clockWreath = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.09, 12, 32), matStuccoRelief);
  clockWreath.position.set(0, 1.88, 0.46);
  clockTower.add(clockWreath);

  // Acele ceasului (animate în timp real / la comanda utilizatorului)
  const handsGroup = new THREE.Group();
  handsGroup.position.set(0, 1.88, 0.54);

  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.03), matIron);
  hourHand.position.set(0, 0.16, 0);
  const hourPivot = new THREE.Group();
  hourPivot.add(hourHand);
  hourPivot.rotation.z = -Math.PI / 6; // 10:10
  handsGroup.add(hourPivot);

  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.58, 0.03), matIron);
  minHand.position.set(0, 0.24, 0.015);
  const minPivot = new THREE.Group();
  minPivot.add(minHand);
  minPivot.rotation.z = Math.PI / 3;
  handsGroup.add(minPivot);

  const centerPin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), matGold);
  handsGroup.add(centerPin);

  clockTower.add(handsGroup);

  // CUPOLA BULBARĂ (stil neo-baroc vienez, în spatele/deasupra frontonului cu ceas)
  const domeGroup = new THREE.Group();
  domeGroup.position.set(0, 0.65, -0.52);

  // Tambur octogonal/pătrat sub bulb
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.35, 1.35, 8), matDomeCopper);
  drum.rotation.y = Math.PI / 8;
  drum.position.set(0, 0.68, 0);
  domeGroup.add(drum);

  // Bulbul propriu-zis (profil de ceapă/clopot vienez cu LatheGeometry)
  const bulbPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.12, 0.0),
    new THREE.Vector2(1.42, 0.45),
    new THREE.Vector2(1.48, 0.92),
    new THREE.Vector2(1.24, 1.42),
    new THREE.Vector2(0.72, 1.82),
    new THREE.Vector2(0.52, 2.15)
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbPoints, 8);
  const bulbMesh = new THREE.Mesh(bulbGeo, matDomeCopper);
  bulbMesh.rotation.y = Math.PI / 8;
  bulbMesh.position.set(0, 1.35, 0);
  bulbMesh.castShadow = true;
  domeGroup.add(bulbMesh);

  // LANTERNA DESCHISĂ (foișorul clopotului cu 4 colonete și arcade, vizibilă în foto!)
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0, 3.50, 0);

  const lanternBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.18, 1.05), matTrim);
  lanternGroup.add(lanternBase);

  // 4 colonete de colț în lanternă
  [
    [-0.38, -0.38],
    [0.38, -0.38],
    [-0.38, 0.38],
    [0.38, 0.38]
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.18, 10), matTrim);
    col.position.set(cx, 0.65, cz);
    lanternGroup.add(col);
  });

  // Clopotul de bronz vizibil în interiorul lanternei!
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 16), matGold);
  bell.position.set(0, 0.78, 0);
  lanternGroup.add(bell);

  const lanternCornice = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.2, 1.16), matTrim);
  lanternCornice.position.set(0, 1.28, 0);
  lanternGroup.add(lanternCornice);

  // Coiful piramidal ascuțit (fleșa) + giruetă din fier forjat
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.85, 4), matDomeCopper);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 2.28, 0);
  spire.castShadow = true;
  lanternGroup.add(spire);

  // Finial (tijă fier forjat + sferă aurită în vârf)
  const finialRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.15, 8), matIron);
  finialRod.position.set(0, 3.65, 0);
  lanternGroup.add(finialRod);

  const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), matGold);
  finialBall.position.set(0, 3.38, 0);
  lanternGroup.add(finialBall);

  const weathervane = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.02), matGold);
  weathervane.position.set(0.14, 4.02, 0);
  lanternGroup.add(weathervane);

  domeGroup.add(lanternGroup);
  clockTower.add(domeGroup);
  cornerGroup.add(clockTower);
  root.add(cornerGroup);

  // ── 6. Aripa Dreaptă (Strada Domnească nr. 14 — 4 travee + prăvălii cu marchize)
  // Fațada la x = 2.2, privește spre +X, se întinde de la z = 0.55 până la z = -10.2
  const eastFacade = new THREE.Group();
  eastFacade.position.set(2.2, 0, 0);
  eastFacade.rotation.y = Math.PI / 2; // Acum axa locală +Z este spre +X global, iar +X local este spre -Z global!

  // 4 travee pe Strada Domnească (local x = 1.65, 3.95, 6.25, 8.55 -> global z = -1.65, -3.95, -6.25, -8.55)
  const bayCoords = [1.65, 3.95, 6.25, 8.55];
  bayCoords.forEach((bx, idx) => {
    const bay = createFacadeBay({ width: 1.65 });
    bay.position.set(bx, 0, 0);
    eastFacade.add(bay);

    // Vitrină comercială la parter pe Str. Domnească
    const shopW = 1.95;
    const sf = new THREE.Mesh(new THREE.BoxGeometry(shopW, 3.35, 0.2), matShopWood);
    sf.position.set(bx, 1.75, 0.06);
    eastFacade.add(sf);

    const sg = new THREE.Mesh(new THREE.BoxGeometry(shopW - 0.26, 2.35, 0.1), matGlassShop);
    sg.position.set(bx, 1.65, 0.12);
    eastFacade.add(sg);

    // Copertină (marchiză) vărgată înclinată peste prăvăliile de la parter (exact ca în foto b84d64e0.jpg!)
    if (idx < 3) {
      const awningGroup = new THREE.Group();
      awningGroup.position.set(bx, 3.18, 0.18);
      const canopy = new THREE.Mesh(new THREE.PlaneGeometry(shopW + 0.08, 1.45), matAwning);
      canopy.rotation.x = -Math.PI * 0.31;
      canopy.position.set(0, -0.38, 0.58);
      canopy.castShadow = true;
      awningGroup.add(canopy);

      // Brațe metalice laterale ale marchizei
      [-shopW * 0.46, shopW * 0.46].forEach((ax) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.25, 6), matIron);
        arm.rotation.x = Math.PI * 0.38;
        arm.position.set(ax, -0.58, 0.55);
        awningGroup.add(arm);
      });
      eastFacade.add(awningGroup);
    }
  });

  // Pilaștri colosali între traveele de pe Str. Domnească
  [0.45, 2.8, 5.1, 7.4, 9.75].forEach((px) => {
    const pil = createColossalPilaster(7.5);
    pil.position.set(px, 0, 0);
    eastFacade.add(pil);
  });

  // Modilioane sub cornișa de pe Str. Domnească
  for (let mx = 0.2; mx <= 10.0; mx += 0.38) {
    const mod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.28), matTrim);
    mod.position.set(mx, 11.55, 0.18);
    eastFacade.add(mod);
  }

  root.add(eastFacade);

  // ── 7. Acoperișul în pantă (mansardă), lucarne „ochi de bou” și coșuri de fum
  const roofGroup = new THREE.Group();
  roofGroup.position.set(0, 11.95, 0);

  // Acoperiș peste aripa vestică
  const roofWest = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.4, 4), matRoofSlate);
  roofWest.rotation.y = Math.PI / 4;
  roofWest.scale.set(1.2, 1, 0.95);
  roofWest.position.set(-2.3, 1.15, -0.8);
  roofWest.castShadow = true;
  roofGroup.add(roofWest);

  // Acoperiș peste aripa estică (Str. Domnească)
  const roofEast = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.5, 4), matRoofSlate);
  roofEast.rotation.y = Math.PI / 4;
  roofEast.scale.set(0.95, 1, 1.45);
  roofEast.position.set(-0.9, 1.2, -5.2);
  roofEast.castShadow = true;
  roofGroup.add(roofEast);

  // Lucarnă „ochi de bou” (oculus) pe panta vestică (vizibilă în ambele fotografii!)
  const oculusGroup = new THREE.Group();
  oculusGroup.position.set(-3.95, 0.55, 1.75);
  const oculusFrame = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 20), matTrim);
  oculusGroup.add(oculusFrame);
  const oculusDark = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), matGlassUpper);
  oculusDark.position.z = 0.02;
  oculusGroup.add(oculusDark);
  roofGroup.add(oculusGroup);

  // Coșuri de fum din zidărie pe coamă (vizibile în fotografii)
  [
    [-4.8, 1.65, 0.6],
    [-2.8, 1.85, -1.2],
    [-0.6, 1.85, -4.5],
    [-0.6, 1.85, -8.2]
  ].forEach(([cx, cy, cz]) => {
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.45, 0.52), matTrim);
    chim.position.set(cx, cy, cz);
    chim.castShadow = true;
    roofGroup.add(chim);
    const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.64), matPlinth);
    chimCap.position.set(cx, cy + 0.75, cz);
    roofGroup.add(chimCap);
  });

  root.add(roofGroup);

  // ── 8. Clădirile adiacente pentru context urban autentic (din fotografii) ─
  // 8A. Stânga: Prăvălia parter „LEON LILIENFELD” (băuturi fine, lipită de aripa vestică)
  const lilienfeld = new THREE.Group();
  lilienfeld.name = 'PravaliaLilienfeld';
  lilienfeld.position.set(-8.1, 0, 2.85);

  const lilBody = new THREE.Mesh(new THREE.BoxGeometry(5.0, 4.45, 5.2), matLilienfeldWall);
  lilBody.position.set(0, 2.225, -1.3);
  lilBody.castShadow = true;
  lilBody.receiveShadow = true;
  lilienfeld.add(lilBody);

  // Frontonul înclinat cu firma „LILIENFELD” (vizibil în stânga fotografiei b84d64e0.jpg)
  const lilSignTex = makeSignTexture('LEON LILIENFELD', 'PRIMA SPECIALITATE DE LICORURI', {
    bg: '#f2ead9',
    fg: '#1f1b17',
    subFg: '#4c3f33',
    border: '#6a5b48'
  });
  const lilSignBoard = new THREE.Mesh(
    new THREE.BoxGeometry(4.85, 0.92, 0.18),
    new THREE.MeshStandardMaterial({ map: lilSignTex, roughness: 0.75 })
  );
  lilSignBoard.position.set(0, 4.15, 1.34);
  lilSignBoard.rotation.x = -0.12;
  lilienfeld.add(lilSignBoard);

  // 2 uși/vitrine la parterul Lilienfeld
  [-1.25, 1.15].forEach((dx) => {
    const df = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.05, 0.18), matShopWood);
    df.position.set(dx, 1.525, 1.32);
    lilienfeld.add(df);
    const dg = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.25, 0.1), matGlassShop);
    dg.position.set(dx, 1.65, 1.36);
    lilienfeld.add(dg);
  });

  root.add(lilienfeld);

  // 8B. Dreapta-spate pe Strada Domnească: Imobilul vecin P+1E (cu 4 travee și marchize)
  const neighborEast = new THREE.Group();
  neighborEast.position.set(-0.8, 0, -13.6);

  const nbBody = new THREE.Mesh(new THREE.BoxGeometry(6.0, 8.2, 6.8), matNeighborWall);
  nbBody.position.set(0, 4.1, 0);
  nbBody.castShadow = true;
  nbBody.receiveShadow = true;
  neighborEast.add(nbBody);

  const nbCornice = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.28, 7.0), matTrim);
  nbCornice.position.set(0, 8.15, 0);
  neighborEast.add(nbCornice);

  // Ferestre pe fațada vecinului spre Str. Domnească (x = +3.0)
  [-2.2, -0.75, 0.75, 2.2].forEach((nz) => {
    const nw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.75, 0.88), matGlassUpper);
    nw.position.set(3.02, 5.85, nz);
    neighborEast.add(nw);
    const nf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.95, 1.04), matTrim);
    nf.position.set(3.0, 5.85, nz);
    neighborEast.add(nf);

    // Prăvălie parter + marchiză
    const ns = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.85, 1.15), matShopWood);
    ns.position.set(3.01, 1.45, nz);
    neighborEast.add(ns);
  });

  root.add(neighborEast);

  // ── 9. Elemente de atmosferă & scară umană (stâlp telegraf, felinar, siluetă 1900)
  // Stâlpul de telegraf/electricitate din fața fațadei vestice (apare în foto b84d64e0.jpg!)
  const poleGroup = new THREE.Group();
  poleGroup.position.set(-2.9, 0, 5.8);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.14, 9.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.9 })
  );
  pole.position.y = 4.6;
  pole.castShadow = true;
  poleGroup.add(pole);

  // Console cu izolatori de porțelan alb
  [7.6, 8.2, 8.8].forEach((py) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), matIron);
    bar.position.set(0, py, 0);
    poleGroup.add(bar);
    [-0.45, -0.18, 0.18, 0.45].forEach((ix) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), matTrim);
      ins.position.set(ix, py + 0.07, 0);
      poleGroup.add(ins);
    });
  });
  root.add(poleGroup);

  // Felinar stradal de epocă pe colțul trotuarului + lumină punctuală pentru modul Noapte
  const streetLamp = new THREE.Group();
  streetLamp.position.set(3.2, 0, 5.2);
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 3.8, 10), matIron);
  lampPost.position.y = 1.9;
  lampPost.castShadow = true;
  streetLamp.add(lampPost);

  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: new THREE.Color(0xffb44c),
    emissiveIntensity: 0.25
  });
  windowGlassMaterials.push({ mat: lampGlobeMat, nightColor: 0xffb44c, intensity: 2.5 });

  const lampGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), lampGlobeMat);
  lampGlobe.position.y = 3.95;
  streetLamp.add(lampGlobe);

  const streetPointLight = new THREE.PointLight(0xffb14a, 0, 18, 1.6);
  streetPointLight.position.set(3.2, 4.1, 5.2);
  root.add(streetPointLight);
  lampLights.push({ light: streetPointLight, nightIntensity: 2.4 });

  // Lumină caldă la portalul de colț și la ceas pentru modul de seară
  const portalLight = new THREE.PointLight(0xffbe63, 0, 12, 1.5);
  portalLight.position.set(2.4, 3.2, 2.4);
  root.add(portalLight);
  lampLights.push({ light: portalLight, nightIntensity: 1.8 });

  const clockLight = new THREE.PointLight(0xffe09e, 0, 10, 1.5);
  clockLight.position.set(2.3, 13.8, 2.3);
  root.add(clockLight);
  lampLights.push({ light: clockLight, nightIntensity: 1.5 });

  root.add(streetLamp);

  // Siluetă umană la scară (1,75 m — domn cu pălărie și baston în fața portalului, ca în cartea poștală din 1900!)
  const figureGroup = new THREE.Group();
  figureGroup.position.set(1.15, 0.18, 3.25);
  figureGroup.rotation.y = Math.PI * 0.2;
  const figMat = new THREE.MeshStandardMaterial({ color: 0x1e1c1a, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 1.28, 10), figMat);
  body.position.y = 0.64;
  body.castShadow = true;
  figureGroup.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), figMat);
  head.position.y = 1.42;
  figureGroup.add(head);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 12), figMat);
  hatBrim.position.y = 1.50;
  figureGroup.add(hatBrim);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 12), figMat);
  hatTop.position.y = 1.57;
  figureGroup.add(hatTop);
  root.add(figureGroup);

  // ── Colectăm toate mesh-urile pentru modul Schiță Arhitecturală (wireframe) ─
  const allMeshes = [];
  root.traverse((obj) => {
    if (obj.isMesh) {
      allMeshes.push(obj);
    }
  });

  // ── Metode de control expuse către inspectorul 3D ──────────────────────────
  function setNightMode(isNight) {
    windowGlassMaterials.forEach(({ mat, nightColor, intensity }) => {
      mat.emissive.setHex(isNight ? nightColor : 0x000000);
      mat.emissiveIntensity = isNight ? intensity : 0.0;
    });
    lampLights.forEach(({ light, nightIntensity }) => {
      light.intensity = isNight ? nightIntensity : 0;
    });
  }

  function setWireframeMode(isWireframe) {
    allMeshes.forEach((m) => {
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => { mat.wireframe = isWireframe; });
      } else if (m.material) {
        m.material.wireframe = isWireframe;
      }
    });
  }

  function setClockHands(hours, minutes) {
    const hAngle = -((hours % 12) + minutes / 60) * (Math.PI / 6);
    const mAngle = -(minutes % 60) * (Math.PI / 30);
    hourPivot.rotation.z = hAngle;
    minPivot.rotation.z = mAngle;
  }

  return {
    root,
    setNightMode,
    setWireframeMode,
    setClockHands
  };
}

// ── Metadate, Presete Cameră și Pini Arhitecturali pentru Casa Helder ────────
export const CASA_HELDER_SPEC = {
  id: 'loc-229',
  slug: 'casa-helder',
  name: 'Casa & Bijuteria „Helder”',
  name_en: '“Helder” House & Jewellery',
  subtitle: 'Str. Domnească nr. 14 · Turnul cu ceasul vienez',
  subtitle_en: '14 Domnească St. · The Viennese Clock Tower',
  built: 'cca. 1900',
  demolished: '24–25 august 1944',
  style: 'Eclectic / Neo-Rococo de școală vieneză',
  style_en: 'Eclectic / Viennese Neo-Rococo',
  height_m: '18,5 m (până în vârful fleșei)',
  regim: 'Parter comercial + 2 Etaje + Turn cu ceas și cupolă bulbară',
  owner: 'Moritz Helder (bijutier născut în Austria, Furnizor al Casei Regale)',
  summary: 'Clădirea-reper a flancului nordic al Pieței Regale, la intersecția Străzii Domnești nr. 14 cu Strada Fraternității. Renumită în toată epoca interbelică pentru bijuteria de lux de la parter și pentru turnul cu ceasul vienez „mare cât o roată de car, care mergea cu precizie astronomică și bătea orele și jumătățile de oră”. Distrusă prin minare și incendiere de trupele germane în retragere în noaptea de 24–25 august 1944.',
  summary_en: 'The landmark corner building on the northern flank of Galați’s Royal Square (14 Domnească Street at Fraternității Street). Famous throughout the Belle Époque and interwar period for its Royal Warrant jewellery store and its Viennese clock tower “as large as a cartwheel, keeping astronomical time and striking the hours and half-hours”. Destroyed on the night of 24–25 August 1944.',
  quote: '„O casă mare, cu două etaje și cu turn, parcă ar fi fost unul din turnurile primăverii vieneze, și-n turn un ceas mare cât o roată de car, care bătea orele și jumătățile de oră.” — Dr. Cristian Mușețeanu (citat de Sandel Dumitru, vol. VII)',
  quote_en: '“A large house, with two storeys and a tower, as if it were one of the towers of the Viennese spring, and in the tower a clock as big as a cartwheel, which struck the hours and the half-hours.” — Dr. Cristian Mușețeanu',

  // Unghiuri de cameră predefinite (inclusiv unghiul exact al cărții poștale din 1900!)
  cameraPresets: [
    {
      id: 'postcard-1900',
      label: '📷 Unghi carte poștală (1900)',
      label_en: '📷 1900 Postcard Angle',
      pos: [11.5, 5.2, 16.5],
      target: [0.2, 6.8, -0.5]
    },
    {
      id: 'clock-tower',
      label: '🕰️ Turnul cu ceas',
      label_en: '🕰️ The Clock Tower',
      pos: [7.2, 14.8, 7.6],
      target: [1.3, 13.8, 1.3]
    },
    {
      id: 'portal-helder',
      label: '👑 Portal & Vitrina Helder',
      label_en: '👑 Portal & Jewellery Shop',
      pos: [3.2, 2.8, 9.2],
      target: [0.1, 2.5, 1.8]
    },
    {
      id: 'domneasca-wing',
      label: '🏛️ Fațada Str. Domnească',
      label_en: '🏛️ Domnească St. Facade',
      pos: [16.5, 6.5, -4.5],
      target: [1.5, 5.8, -4.5]
    },
    {
      id: 'aerial',
      label: '🦅 Vedere aeriană',
      label_en: '🦅 Aerial View',
      pos: [16.0, 19.5, 16.0],
      target: [-0.5, 6.0, -2.0]
    }
  ],

  // Pini interactivi 3D pe fațadă
  hotspots: [
    {
      id: 'hs-ceas',
      num: '1',
      pos: [1.95, 13.9, 1.95],
      camPos: [7.2, 14.8, 7.6],
      camTarget: [1.3, 13.8, 1.3],
      title: 'Turnul cu ceasul vienez și cupola bulbară',
      title_en: 'Viennese Clock Tower & Bulbous Dome',
      text: 'Elementul-simbol al clădirii: fronton baroc curbiliniu încadrat de volute și urne decorative, adăpostind cadranul cu cifre romane. Deasupra frontonului se înalță cupola bulbară din tablă fălțuită și lanterna deschisă cu patru colonete în care se afla clopotul ce bătea orele și jumătățile de oră.',
      text_en: 'The building’s signature feature: a curvilinear Baroque gable flanked by volutes and urns framing the Roman-numeral clock dial, crowned by a Viennese bulbous dome and an open bell lantern that struck the hours and half-hours.'
    },
    {
      id: 'hs-erker',
      num: '2',
      pos: [2.15, 7.6, 2.15],
      camPos: [8.5, 8.2, 8.5],
      camTarget: [1.4, 7.5, 1.4],
      title: 'Bovindoul de colț (Erker) cu stucatură Neo-Rococo',
      title_en: 'Corner Erker with Neo-Rococo Stucco',
      text: 'Colțul teșit dinspre Piața Regală este scos în consolă pe două etaje, susținut de console baroce masive. Are o fereastră largă centrală flancată de două ferestre înguste și panouri parapet cu basoreliefuri florale și cartușe de inspirație vieneză.',
      text_en: 'The chamfered corner facing the Royal Square projects out across two storeys on heavy Baroque corbels, featuring a tripartite window arrangement and ornate Viennese floral cartouches.'
    },
    {
      id: 'hs-bijuterie',
      num: '3',
      pos: [-1.35, 2.8, 2.45],
      camPos: [-1.5, 2.6, 8.5],
      camTarget: [-0.8, 2.3, 2.0],
      title: 'Vitrina „M. HELDER” — Furnizor al Casei Regale',
      title_en: '“M. HELDER” Display Window — Royal Warrant',
      text: 'La parterul din stânga portalului se afla vitrina principală a bijuteriei lui Moritz Helder, surmontată de firma cu litere aurite „M. HELDER” și de stema regală (coroana monarhului susținută de doi lei). Iorgu Iordan amintea că magazinul „putea face figură frumoasă într-o metropolă occidentală”.',
      text_en: 'To the left of the corner portal stood the main display window of Moritz Helder’s jewellery shop, topped by the “M. HELDER” fascia and the Romanian Royal Coat of Arms.'
    },
    {
      id: 'hs-portal',
      num: '4',
      pos: [1.75, 2.2, 1.75],
      camPos: [4.8, 2.5, 5.8],
      camTarget: [1.3, 2.0, 1.3],
      title: 'Portalul de colț în arc în plin cintru',
      title_en: 'Corner Semicircular Arched Portal',
      text: 'Intrarea principală în bijuterie se făcea direct din colțul intersecției, printr-un portal înalt în arc semicircular cu cheie de boltă decorată, ușă dublă vitrată și supralumină radială.',
      text_en: 'The main entrance opened directly onto the corner intersection through a tall semicircular arch with a sculpted keystone, double glazed doors, and a radial fanlight.'
    },
    {
      id: 'hs-domneasca',
      num: '5',
      pos: [2.45, 5.8, -4.2],
      camPos: [12.5, 5.5, -4.0],
      camTarget: [2.0, 5.2, -4.2],
      title: 'Fațada de pe Strada Domnească nr. 14 și marchizele',
      title_en: '14 Domnească Street Facade & Striped Awnings',
      text: 'Aripa lungă de pe Strada Domnească este ritmată de patru travee încadrate de pilaștri colosali pe două niveluri, ferestre în arc la etajul al doilea și o cornișă cu modilioane dese. La parter, prăvăliile erau protejate de marchize retractabile din pânză vărgată.',
      text_en: 'The long wing along Domnească Street is structured into four bays framed by colossal two-storey pilasters, camber-arched second-floor windows, and retractable striped canvas awnings over the ground-floor shops.'
    },
    {
      id: 'hs-lilienfeld',
      num: '6',
      pos: [-7.8, 3.8, 4.2],
      camPos: [-8.5, 3.8, 11.5],
      camTarget: [-7.5, 2.5, 2.2],
      title: 'Prăvălia vecină „Leon Lilienfeld” (context urban)',
      title_en: 'Neighbouring “Leon Lilienfeld” Shop (Urban Context)',
      text: 'Lipită de calcanul vestic al Casei Helder se afla prăvălia joasă (parter) de băuturi fine a lui Leon Lilienfeld („Prima Specialitate de Licoruri”), al cărei regim scăzut de înălțime punea și mai puternic în valoare silueta verticală a turnului cu ceas.',
      text_en: 'Attached to the western flank stood Leon Lilienfeld’s single-storey fine liquors shop, whose low roofline accentuated the dramatic verticality of Helder’s corner clock tower.'
    }
  ],

  // Fotografii istorice cu preset de cameră asociat pentru comparație directă 3D ↔ Foto
  photos: [
    {
      src: '../assets/images/local/casa-bijuteria-helder-turnul-cu-ceasul-vienez-ca8d2e79.jpg',
      caption: 'Carte poștală „Vederi din Galatz — Str. Domnească, Casele Helder” (cca. 1905). Se disting clar bovindoul de colț, cadranul ceasului, cupola bulbară și lanterna cu clopot.',
      caption_en: 'Postcard “Views from Galatz — Domnească St., Helder House” (c. 1905), showing the corner bay, clock face, bulbous dome and bell lantern.',
      presetId: 'postcard-1900'
    },
    {
      src: '../assets/images/local/casa-bijuteria-helder-turnul-cu-ceasul-vienez-b84d64e0.jpg',
      caption: 'Casa Helder cu firma „M. HELDER” la parter, marchizele deschise pe Str. Domnească, trăsura în fața intrării și prăvălia „LILIENFELD” în stânga.',
      caption_en: 'Helder House with the “M. HELDER” sign on the ground floor, open awnings along Domnească St., a horse carriage at the portal, and the “LILIENFELD” shop on the left.',
      presetId: 'portal-helder'
    },
    {
      src: '../assets/images/local/casa-bijuteria-helder-turnul-cu-ceasul-vienez-860511a7.jpg',
      caption: 'Perspectivă lungă pe Strada Domnească („Suvenir din Galați”), cu silueta turnului Helder dominând intersecția din fundal dreapta.',
      caption_en: 'Long perspective along Domnească Street (“Souvenir from Galați”), with Helder’s clock tower dominating the intersection in the background right.',
      presetId: 'domneasca-wing'
    },
    {
      src: '../assets/images/pubcrawl/11-piata-regala_17.jpg',
      caption: 'Strada Domnească în anii ’30 — vedere spre Piața Regală și statuia lui Costache Negri.',
      caption_en: 'Domnească Street in the 1930s — view towards the Royal Square and the Costache Negri statue.',
      presetId: 'aerial'
    }
  ]
};
