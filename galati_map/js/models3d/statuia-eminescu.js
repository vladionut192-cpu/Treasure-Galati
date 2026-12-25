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

const STEP = { w: 3.0, h: 0.35, d: 2.4 };
const DIE = { w: 1.9, h: 1.1, d: 1.4 };
const ROCK_TOP = 2.05;     // vârful stâncii pe care stau figurile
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
    ? new THREE.MeshStandardMaterial({ color: 0x6e5a3a, roughness: 0.38, metalness: 0.8, flatShading: true })
    : new THREE.MeshStandardMaterial({ color: 0xf1eee7, roughness: 0.45, metalness: 0.02, flatShading: true });
  const matRock = bronze
    ? matPedestalDark
    : new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.6, metalness: 0.02, flatShading: true });
  const matInscr = new THREE.MeshStandardMaterial({ map: makeInscriptionTexture(), transparent: true, roughness: 0.6 });

  function add(geo, mat, x, y, z, parent = root) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // ── 1. Soclul de marmură: treaptă, bază profilată, cub cu inscripție, cornișă ──
  add(new THREE.BoxGeometry(STEP.w, STEP.h, STEP.d), matPedestalDark, 0, STEP.h / 2, 0);
  add(new THREE.BoxGeometry(DIE.w + 0.3, 0.16, DIE.d + 0.3), matPedestal, 0, STEP.h + 0.08, 0);
  const dieY0 = STEP.h + 0.16;
  add(new THREE.BoxGeometry(DIE.w, DIE.h, DIE.d), matPedestal, 0, dieY0 + DIE.h / 2, 0);
  const capY = dieY0 + DIE.h;
  add(new THREE.BoxGeometry(DIE.w + 0.22, 0.1, DIE.d + 0.22), matPedestal, 0, capY + 0.05, 0);
  add(new THREE.BoxGeometry(DIE.w + 0.08, 0.1, DIE.d + 0.08), matPedestal, 0, capY + 0.15, 0);
  const inscr = add(new THREE.PlaneGeometry(1.5, 0.375), matInscr, 0, dieY0 + DIE.h * 0.62, -DIE.d / 2 - 0.006);
  inscr.rotation.y = Math.PI;
  // Placa de marmură de sub inscripție (vizibilă în foto din 1921)
  add(new THREE.BoxGeometry(0.62, 0.42, 0.04), matPedestalDark, 0, dieY0 + 0.3, -DIE.d / 2 - 0.02);

  // Stânca brută pe care stau figurile
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const j = 1 + 0.12 * Math.sin(i * 12.9898) * Math.cos(i * 4.1414);
    pos.setXYZ(i, pos.getX(i) * j, pos.getY(i) * j, pos.getZ(i) * j);
  }
  rockGeo.computeVertexNormals();
  const rock = add(rockGeo, matRock, 0, capY + 0.2, 0.05);
  rock.scale.set(0.95, 0.3, 0.7);

  // ── 2. Poetul: mantie lungă (lathe), umeri, cap cu păr bogat ──
  const poet = new THREE.Group();
  poet.position.set(0.15, ROCK_TOP - 0.1, 0.05);
  root.add(poet);
  const s = POET_H / 2.7;
  const cloakProfile = [
    [0.0, 0.0], [0.5, 0.0], [0.52, 0.12], [0.47, 0.6], [0.41, 1.1],
    [0.37, 1.55], [0.36, 1.85], [0.36, 2.04], [0.3, 2.19], [0.12, 2.27], [0.0, 2.28]
  ].map(([r, y]) => new THREE.Vector2(r * s, y * s));
  const cloak = add(new THREE.LatheGeometry(cloakProfile, 12), matFigure, 0, 0, 0, poet);
  cloak.scale.set(1, 1, 0.72);
  // Pliul mantiei aruncat peste umăr (volum asimetric din foto 1915)
  const drape = add(new THREE.CylinderGeometry(0.12 * s, 0.3 * s, 1.9 * s, 7), matFigure, 0.2 * s, 1.15 * s, -0.08 * s, poet);
  drape.rotation.z = 0.12;
  // Umerii și pieptul
  const shoulders = add(new THREE.SphereGeometry(1, 10, 6), matFigure, 0, 2.18 * s, 0, poet);
  shoulders.scale.set(0.42 * s, 0.15 * s, 0.25 * s);
  // Brațul stâng îndoit la piept, mâna ținând mantia
  const arm = add(new THREE.CapsuleGeometry(0.065 * s, 0.42 * s, 3, 6), matFigure, -0.12 * s, 1.85 * s, -0.2 * s, poet);
  arm.rotation.z = 1.2;
  arm.rotation.y = 0.4;
  // Gâtul, capul și părul
  add(new THREE.CylinderGeometry(0.06 * s, 0.07 * s, 0.14 * s, 7), matFigure, 0, 2.33 * s, 0, poet);
  const head = add(new THREE.SphereGeometry(0.14 * s, 10, 8), matFigure, 0, 2.5 * s, -0.01 * s, poet);
  head.scale.set(0.9, 1.1, 1);
  const hair = add(new THREE.SphereGeometry(0.155 * s, 10, 7), matFigure, 0, 2.56 * s, 0.035 * s, poet);
  hair.scale.set(1.08, 0.88, 1.05);
  // Capul ușor aplecat, privirea „spre interior”
  head.rotation.x = 0.15;

  // ── 3. Muza: figură mai mică, în stânga poetului (dreapta privitorului), cu cununa ridicată ──
  const muse = new THREE.Group();
  muse.position.set(-0.46, ROCK_TOP - 0.08, -0.22);
  muse.rotation.y = 0.6;
  muse.scale.setScalar(1.15); // cca. 1,75 m, capul la pieptul poetului (foto 1915)
  root.add(muse);
  const m = 1.0;
  const bodyProfile = [
    [0.0, 0.0], [0.2, 0.0], [0.19, 0.3], [0.15, 0.7], [0.14, 0.95],
    [0.12, 1.2], [0.13, 1.38], [0.1, 1.5], [0.0, 1.52]
  ].map(([r, y]) => new THREE.Vector2(r * m, y * m));
  const mBody = add(new THREE.LatheGeometry(bodyProfile, 9), matFigure, 0, 0, 0, muse);
  mBody.scale.set(1, 1, 0.75);
  add(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 6), matFigure, 0, 1.56, 0, muse);
  add(new THREE.SphereGeometry(0.095, 9, 7), matFigure, 0, 1.69, 0, muse);
  // Brațul ridicat, ținând cununa de lauri spre poet
  const raised = add(new THREE.CapsuleGeometry(0.04, 0.34, 3, 6), matFigure, 0.17, 1.42, -0.02, muse);
  raised.rotation.z = -1.0;
  const wreath = add(new THREE.TorusGeometry(0.17, 0.035, 5, 14), matFigure, 0.36, 1.58, -0.03, muse);
  wreath.rotation.y = 0.5;
  // Celălalt braț pe lângă corp
  const lower = add(new THREE.CapsuleGeometry(0.035, 0.45, 3, 6), matFigure, -0.13, 1.05, 0, muse);
  lower.rotation.z = 0.08;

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
  height_m: 4.65,
  sources: [
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-c684580e.jpg',
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-14d63182.jpg',
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-7f1b4aa0.jpg',
    '../assets/images/local/statuia-lui-mihai-eminescu-de-frederic-storck-4c051aa8.jpg',
    'OpenStreetMap, nodul 349916174 (material=marble)'
  ],
  notes: 'Documentat în cărțile poștale din 1915, 1921 și 1925: grupul alb, cu poetul în picioare înfășurat într-o mantie lungă și muza mai mică alături, cu brațul ridicat ținând cununa; soclul cu treaptă, cub cu inscripția „EMINESCU” și stâncă brută sub figuri. Cardul și OSM consemnează marmura (soclu de Carrara, mâna de marmură a muzei), de aceea materialul implicit este marmura albă, nu bronzul. Estimat: toate dimensiunile (cca. 3 × 2,4 m la bază, cca. 4,6 m înălțime), poziția exactă a muzei și a brațelor. Figurile sunt stilizate intenționat, fără trăsături de portret.'
};
