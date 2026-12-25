// Heritage Galați: model 3D procedural (erou pentru „Galați 1930”):
// Statuia lui Mihai Eminescu de Frederic Storck, Parcul Municipal (azi Parcul Eminescu)
// Dezvelită la 16 octombrie 1911 · în picioare (card loc-113)
//
// Figură stilizată, low-poly: poetul în picioare, înfășurat în mantie, cu muza alături
// ținând cununa. Nu e un portret: volumele urmăresc doar silueta din cărțile poștale.
// Fotografiile și OSM (material=marble) arată un grup din marmură albă, nu din bronz;
// implicit modelul e de marmură, iar opțiunea { material: 'bronze' } rămâne disponibilă.
//
// Convenție (SPEC, Interfața 2): metri, Y în sus, sol la y = 0, originea în centrul
// soclului, fața principală (inscripția „EMINESCU”) privește spre -Z.

import * as THREE from '../../vendor/three/three.module.min.js';

const STEP = { w: 3.0, h: 0.25, d: 2.4 };
const DIE = { w: 1.9, h: 0.95, d: 1.4 };
const ROCK_TOP = 1.95;     // vârful blocului brut pe care stau figurile
const POET_H = 2.7;        // poetul, ușor peste mărimea naturală (estimat)

function makeInscriptionTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(70,62,52,0.85)';
  ctx.fillText('EMINESCU', 256, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('EMINESCU', 254, 63);
  return new THREE.CanvasTexture(c);
}

export function buildStatuiaEminescuModel(opts = {}) {
  const root = new THREE.Group();
  root.name = 'StatuiaEminescu';
  const bronze = opts.material === 'bronze';

  const matPedestal = new THREE.MeshStandardMaterial({ color: 0xdcd8cf, roughness: 0.55, metalness: 0.04 });
  const matPedestalDark = new THREE.MeshStandardMaterial({ color: 0xc9c4b9, roughness: 0.6, metalness: 0.04 });
  const matFigure = bronze
    ? new THREE.MeshStandardMaterial({ color: 0x6e5a3a, roughness: 0.38, metalness: 0.8 })
    : new THREE.MeshStandardMaterial({ color: 0xeeebe4, roughness: 0.42, metalness: 0.02 });
  const matRock = bronze
    ? matPedestalDark
    : new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.6, metalness: 0.02, flatShading: true });
  const matInscr = new THREE.MeshStandardMaterial({ map: makeInscriptionTexture(), alphaTest: 0.3, roughness: 0.6 });

  function add(geo, mat, x, y, z, parent = root) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // ── 1. Soclul: două trepte, bază profilată, cub cu inscripție, cornișă ──
  // Treptele apar în cartea poștală 7f1b4aa0; cubul lat și scund în cea din 1915 (c684580e).
  add(new THREE.BoxGeometry(STEP.w, STEP.h, STEP.d), matPedestalDark, 0, STEP.h / 2, 0);
  const s2 = { w: STEP.w - 0.5, h: 0.22, d: STEP.d - 0.45 };
  add(new THREE.BoxGeometry(s2.w, s2.h, s2.d), matPedestalDark, 0, STEP.h + s2.h / 2, 0);
  const baseY = STEP.h + s2.h;
  add(new THREE.BoxGeometry(DIE.w + 0.26, 0.14, DIE.d + 0.26), matPedestal, 0, baseY + 0.07, 0);
  add(new THREE.BoxGeometry(DIE.w + 0.12, 0.08, DIE.d + 0.12), matPedestal, 0, baseY + 0.18, 0);
  const dieY0 = baseY + 0.22;
  add(new THREE.BoxGeometry(DIE.w, DIE.h, DIE.d), matPedestal, 0, dieY0 + DIE.h / 2, 0);
  const capY = dieY0 + DIE.h;
  add(new THREE.BoxGeometry(DIE.w + 0.08, 0.08, DIE.d + 0.08), matPedestal, 0, capY + 0.04, 0);
  add(new THREE.BoxGeometry(DIE.w + 0.22, 0.12, DIE.d + 0.22), matPedestal, 0, capY + 0.14, 0);
  // Placa superioară, mai îngustă, pe care stă blocul sculptat (foto 1915)
  add(new THREE.BoxGeometry(DIE.w - 0.2, 0.14, DIE.d - 0.15), matPedestal, 0, capY + 0.27, 0);
  const inscr = add(new THREE.PlaneGeometry(1.5, 0.375), matInscr, 0, dieY0 + DIE.h * 0.55, -DIE.d / 2 - 0.006);
  inscr.rotation.y = Math.PI;

  // Blocul brut de marmură pe care stau figurile (cioplit „neterminat”, foto 1915)
  const rockGeo = new THREE.IcosahedronGeometry(1, 2);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const j = 1 + 0.1 * Math.sin(x * 9.1 + z * 4.3) * Math.cos(y * 7.7 + x * 3.1);
    pos.setXYZ(i, x * j, y * j, z * j);
  }
  rockGeo.computeVertexNormals();
  const topY = capY + 0.34;
  const rock = add(rockGeo, matRock, 0, topY, 0.02);
  rock.scale.set(0.82, 0.26, 0.6);

  // Mantie cu falduri: profil rotit (lathe) cu raza modulată de unghi și înălțime
  function draped(profile, segs, folds, amp, sq) {
    const g = new THREE.LatheGeometry(profile, segs);
    const p = g.attributes.position;
    const yMax = profile[profile.length - 1].y;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      const t = 1 - y / yMax;                                   // faldurile cresc spre poale
      const k = 1 + amp * t * (Math.sin(a * folds + y * 1.7) * 0.7 + Math.sin(a * (folds + 3) - y * 2.3) * 0.3);
      p.setXYZ(i, x * k, y, z * k * sq);
    }
    g.computeVertexNormals();
    return g;
  }

  // ── 2. Poetul: mantie amplă până la pământ, cu trenă spre spate, umeri, cap cu păr bogat ──
  const poet = new THREE.Group();
  poet.position.set(0.12, ROCK_TOP, 0.08);
  poet.rotation.y = -0.18;                                      // ușor întors spre muză
  root.add(poet);
  const s = POET_H / 2.7;
  const V = (r, y) => new THREE.Vector2(r * s, y * s);
  const cloakProfile = [
    V(0.0, 0.0), V(0.6, 0.0), V(0.62, 0.06), V(0.55, 0.35), V(0.46, 0.8), V(0.4, 1.2),
    V(0.37, 1.55), V(0.36, 1.82), V(0.35, 2.0), V(0.29, 2.13), V(0.16, 2.21), V(0.07, 2.24), V(0.0, 2.25)
  ];
  add(draped(cloakProfile, 24, 7, 0.22, 0.74), matFigure, 0, 0, 0, poet);
  // Trena mantiei, revărsată pe bloc în spate și spre stânga lui (masa largă de la bază, foto 1915)
  const train = add(draped([V(0, 0), V(0.5, 0), V(0.42, 0.3), V(0.24, 0.75), V(0.0, 0.95)], 14, 5, 0.2, 0.8), matFigure, 0.12 * s, 0, 0.28 * s, poet);
  train.scale.set(1.15, 1, 1.1);
  // Marginea mantiei, strânsă de mâna dreaptă la piept: un val în relief pe diagonală
  const edge = add(new THREE.CylinderGeometry(0.05 * s, 0.09 * s, 1.5 * s, 8), matFigure, -0.1 * s, 1.15 * s, -0.27 * s, poet);
  edge.rotation.z = 0.16;
  edge.scale.set(1, 1, 0.6);
  add(new THREE.SphereGeometry(0.07 * s, 8, 6), matFigure, -0.03 * s, 1.86 * s, -0.25 * s, poet);  // mâna
  // Gulerul ridicat al mantiei
  const collar = add(new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 0.14 * s, 12, 1, true), matFigure, 0, 2.2 * s, 0.01 * s, poet);
  collar.scale.set(1, 1, 0.85);
  // Gâtul, capul (aplecat ușor, privirea „spre interior”) și părul bogat, dat pe spate
  add(new THREE.CylinderGeometry(0.065 * s, 0.075 * s, 0.16 * s, 8), matFigure, 0, 2.3 * s, 0, poet);
  const headG = new THREE.Group();
  headG.position.set(0, 2.46 * s, -0.01 * s);
  headG.rotation.x = 0.14;
  poet.add(headG);
  const head = add(new THREE.SphereGeometry(0.125 * s, 14, 10), matFigure, 0, 0, -0.01 * s, headG);
  head.scale.set(0.86, 1.12, 0.98);
  add(new THREE.SphereGeometry(0.045 * s, 6, 4), matFigure, 0, -0.01 * s, -0.12 * s, headG); // nasul
  const brow = add(new THREE.SphereGeometry(0.1 * s, 10, 6), matFigure, 0, 0.06 * s, -0.04 * s, headG);
  brow.scale.set(1.02, 0.6, 0.9);
  const hair = add(new THREE.SphereGeometry(0.15 * s, 14, 9), matFigure, 0, 0.05 * s, 0.05 * s, headG);
  hair.scale.set(1.0, 0.86, 1.12);
  const hairBack = add(new THREE.SphereGeometry(0.11 * s, 10, 7), matFigure, 0, -0.06 * s, 0.11 * s, headG);
  hairBack.scale.set(1.15, 0.9, 0.8);
  // Mustața (Eminescu poartă mustață în fotografia din 1885)
  const mus = add(new THREE.CapsuleGeometry(0.016 * s, 0.07 * s, 2, 6), matFigure, 0, -0.06 * s, -0.11 * s, headG);
  mus.rotation.z = Math.PI / 2;

  // ── 3. Muza (geniul): figură zveltă, mai mică, la stânga poetului (dreapta privitorului),
  // ridicând cununa de lauri spre el; capul ei ajunge cam la mijlocul poetului (foto 1915) ──
  const muse = new THREE.Group();
  muse.position.set(-0.5, ROCK_TOP, -0.2);
  muse.rotation.y = 0.75;
  root.add(muse);
  const M = (r, y) => new THREE.Vector2(r, y);
  // Draperia de la șolduri în jos, lăsând bustul liber
  add(draped([M(0, 0), M(0.24, 0), M(0.22, 0.12), M(0.17, 0.45), M(0.15, 0.75), M(0.16, 0.86), M(0.13, 0.9), M(0, 0.91)], 14, 6, 0.18, 0.78), matFigure, 0, 0, 0, muse);
  // Bustul
  const torso = add(new THREE.LatheGeometry([M(0, 0), M(0.13, 0), M(0.12, 0.15), M(0.13, 0.3), M(0.12, 0.42), M(0.07, 0.5), M(0, 0.52)], 12), matFigure, 0, 0.86, 0, muse);
  torso.scale.set(1, 1, 0.72);
  add(new THREE.CylinderGeometry(0.035, 0.045, 0.08, 6), matFigure, 0, 1.4, 0, muse);
  const mHead = add(new THREE.SphereGeometry(0.085, 12, 9), matFigure, 0, 1.52, 0, muse);
  mHead.scale.set(0.9, 1.08, 1);
  add(new THREE.SphereGeometry(0.06, 8, 6), matFigure, 0, 1.56, 0.06, muse);            // cocul
  // Brațul drept ridicat (braț + antebraț), ținând cununa deasupra, spre poet
  const up1 = add(new THREE.CapsuleGeometry(0.034, 0.2, 3, 8), matFigure, 0.16, 1.4, -0.01, muse);
  up1.rotation.z = -0.95;
  const up2 = add(new THREE.CapsuleGeometry(0.03, 0.2, 3, 8), matFigure, 0.29, 1.56, -0.02, muse);
  up2.rotation.z = -0.35;
  const wreath = add(new THREE.TorusGeometry(0.15, 0.03, 6, 16), matFigure, 0.36, 1.72, -0.02, muse);
  wreath.rotation.set(0.15, 0.35, 0.1);
  // Brațul stâng coborât, cu mâna pe draperie
  const low1 = add(new THREE.CapsuleGeometry(0.03, 0.3, 3, 8), matFigure, -0.125, 1.03, 0.0, muse);
  low1.rotation.z = 0.18;

  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  root.userData.spec = STATUIA_EMINESCU_SPEC;
  root.userData.setNightMode = () => {};
  return root;
}

export const STATUIA_EMINESCU_SPEC = {
  id: 'statuia-eminescu',
  card: 'loc-113',
  name: 'Statuia lui Mihai Eminescu (Frederic Storck, 1911)',
  name_en: 'Mihai Eminescu Statue (Frederic Storck, 1911)',
  years: '1911 – azi',
  width_m: STEP.w,
  depth_m: STEP.d,
  height_m: 4.6,
  sources: [
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-c684580e.jpg',
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-7f1b4aa0.jpg',
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-2cb688f4.jpg',
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-4c051aa8.jpg',
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-d79916cb.jpg',
    'OpenStreetMap, nodul 349916174 (material=marble)'
  ],
  notes: 'Documentat în cărțile poștale din 1915 (c684580e), 1925, 1926 și 1940: grupul alb de marmură, cu poetul în picioare, înfășurat într-o mantie amplă care se revarsă până pe blocul de piatră, cu capul ușor aplecat și părul bogat; muza (geniul), mult mai mică, stă la stânga lui (în dreapta privitorului) și ridică cununa de lauri spre el, cu capul cam la jumătatea înălțimii poetului; blocul brut, cioplit „neterminat”, de sub figuri; soclul cu cub lat și scund, cu inscripția „EMINESCU”, placă superioară mai îngustă, cornișă și trepte (două trepte în 7f1b4aa0). Cardul și OSM consemnează marmura de Carrara, de aceea materialul implicit este marmura albă. Estimat: toate dimensiunile (cca. 3 × 2,4 m la bază, cca. 4,6 m înălțime), poziția exactă a brațelor și a cununii, faldurile. Figurile sunt stilizate intenționat (low-poly, fără trăsături de portret): ajută la recunoașterea siluetei, nu reproduc sculptura lui Storck.'
};
