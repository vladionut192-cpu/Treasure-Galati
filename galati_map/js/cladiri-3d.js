// Heritage Galați — Inspector 3D pentru clădirile istorice dispărute
// Arhitectură modulară: încarcă modelele procedurale pe rând în scena Three.js.

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { buildCasaHelderModel, CASA_HELDER_SPEC } from './models3d/casa-helder.js';

// ── Catalogul clădirilor dispărute (1 activă + următoarele în atelierul 3D) ─
const BUILDINGS_CATALOG = [
  {
    id: 'loc-229',
    status3d: 'ready',
    order: 1,
    spec: CASA_HELDER_SPEC,
    build: buildCasaHelderModel
  },
  {
    id: 'loc-96',
    status3d: 'queued',
    order: 2,
    name: 'Biserica fortificată „Sf. Gheorghe”',
    name_en: '“St. George” Fortified Church',
    years: '1664–1962',
    image: '../assets/images/local/biserica-fortificata-sf-gheorghe-disparuta-in-1962-56bc8645.jpg',
    blurb: 'Ctitorie din 1664 a negustorului Hagi Mihalache, unde au fost îngropați hatmanul Mazepa (1709) și caimacamul Vogoride. Demolată în 1962 pentru sistematizarea Falezei.',
    blurb_en: 'Founded in 1664 on the Danube bank, burial site of Hetman Ivan Mazepa (1709). Demolished by the communist regime in 1962.'
  },
  {
    id: 'loc-114',
    status3d: 'queued',
    order: 3,
    name: 'Vechea Gară CFR Galați',
    name_en: 'Old Galați Railway Station',
    years: '1872–1944',
    image: '../assets/images/local/gara-cfr-galati-16578eb8.jpg',
    blurb: 'Inaugurată la 13 septembrie 1872 odată cu linia ferată Roman–Galați–București. Distrusă în bombardamentele și minările din august 1944.',
    blurb_en: 'Inaugurated on 13 September 1872 with the Roman–Galați–Bucharest railway line. Destroyed in August 1944.'
  },
  {
    id: 'loc-222',
    status3d: 'queued',
    order: 4,
    name: 'Palatul Bursei (Bursa de Mărfuri)',
    name_en: 'Commodity Exchange Palace',
    years: '1845–1944',
    image: '../assets/images/local/bursa-de-marfuri-galati-palatul-bursei-f6171732.jpg',
    blurb: 'Inima financiară și comercială a portului liber Galați, unde se stabileau cotațiile cerealelor la Dunăre.',
    blurb_en: 'The financial and grain-trading heart of the Free Port of Galați.'
  },
  {
    id: 'loc-122',
    status3d: 'queued',
    order: 5,
    name: 'Hotel Bristol',
    name_en: 'Hotel Bristol',
    years: '1880–1944',
    image: '../assets/images/local/hotel-bristol-4d191e91.jpg',
    blurb: 'Unul dintre marile hoteluri de lux de pe Strada Domnească și Piața Regală, dispărut în incendiul din august 1944.',
    blurb_en: 'One of the grand luxury hotels of Domnească Street and Royal Square, lost in August 1944.'
  },
  {
    id: 'loc-97',
    status3d: 'queued',
    order: 6,
    name: 'Biserica „Sfânta Sofia”',
    name_en: '“St. Sophia” Church',
    years: '1872–1963',
    image: '../assets/images/local/biserica-sfanta-sofia-demolata-in-1963-d9d7e0ae.jpg',
    blurb: 'Monumentală biserică cu două turle, demolată în anul 1963 în timpul regimului comunist.',
    blurb_en: 'Monumental twin-towered church, demolished in 1963 during the communist systematisation.'
  },
  {
    id: 'loc-134',
    status3d: 'queued',
    order: 7,
    name: 'Teatrul Papadopol / Passalacqua',
    name_en: 'Papadopol / Passalacqua Theatre',
    years: '1898–1908',
    image: '../assets/images/local/teatrul-papadopol-passalacqua-1898-distrus-de-incendiu-21f432b3.jpg',
    blurb: 'Sala mare de spectacole a Galațiului de la 1900, avariată de incendiu și demolată în martie 1908.',
    blurb_en: 'Galați’s grand turn-of-the-century theatre hall, demolished in March 1908.'
  }
];

function isEn() {
  return (document.documentElement.lang || 'ro').toLowerCase().startsWith('en');
}

// ── Stare globală scenă 3D ──────────────────────────────────────────────────
let scene, camera, renderer, controls;
let ambientLight, sunLight, hemiLight;
let currentModelInstance = null;
let currentSpec = null;
let activeHotspotId = null;
let isNightMode = false;
let isWireframeMode = false;
let isAutoRotate = false;
let pinsVisible = true;

// Animație zbor cameră
let camAnim = null;

// DOM refs
const stageEl = document.getElementById('viewport-stage');
const canvasWrap = document.getElementById('canvas3d-wrap');
const hotspotsLayer = document.getElementById('hotspots-layer');
const hotspotEls = new Map();

// ── Inițializare Three.js ───────────────────────────────────────────────────
function initThreeScene() {
  scene = new THREE.Scene();

  const rect = canvasWrap.getBoundingClientRect();
  const w = Math.max(rect.width, 320);
  const h = Math.max(rect.height, 320);

  camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 200);
  camera.position.set(11.5, 5.2, 16.5);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  canvasWrap.innerHTML = '';
  canvasWrap.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.495; // nu coboară sub caldarâm
  controls.minDistance = 4.0;
  controls.maxDistance = 42.0;
  controls.target.set(0.2, 6.8, -0.5);

  // Oprește zborul automat dacă utilizatorul rotește manual
  controls.addEventListener('start', () => {
    camAnim = null;
  });

  // Lumini pentru Zi / Seară
  hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x7c6a52, 0.85);
  scene.add(hemiLight);

  ambientLight = new THREE.AmbientLight(0xffeacc, 0.45);
  scene.add(ambientLight);

  sunLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
  sunLight.position.set(18, 26, 20);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 65;
  const d = 18;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  window.addEventListener('resize', onResize, { passive: true });
  requestAnimationFrame(animateLoop);
}

function onResize() {
  if (!renderer || !camera) return;
  const rect = canvasWrap.getBoundingClientRect();
  const w = Math.max(rect.width, 300);
  const h = Math.max(rect.height, 300);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

// ── Încărcarea unei clădiri în scenă ────────────────────────────────────────
function loadBuilding3D(entry) {
  if (currentModelInstance && currentModelInstance.root) {
    scene.remove(currentModelInstance.root);
  }
  currentSpec = entry.spec;
  currentModelInstance = entry.build();
  scene.add(currentModelInstance.root);

  // Aplică starea curentă (zi/noapte, wireframe)
  currentModelInstance.setNightMode(isNightMode);
  currentModelInstance.setWireframeMode(isWireframeMode);

  // Setează ora ceasului la 10:10 inițial
  if (currentModelInstance.setClockHands) {
    currentModelInstance.setClockHands(10, 10);
  }

  renderCatalogStrip(entry.id);
  renderStageOverlays();
  renderHotspotDOM();
  renderDossier();

  // Selectează primul pin și zboară la unghiul cărții poștale din 1900
  if (currentSpec.hotspots && currentSpec.hotspots.length) {
    selectHotspot(currentSpec.hotspots[0].id, false);
  }
  if (currentSpec.cameraPresets && currentSpec.cameraPresets.length) {
    applyCameraPreset(currentSpec.cameraPresets[0].id, false);
  }
}

// ── Zbor lin al camerei către un unghi / pin ────────────────────────────────
function flyCameraTo(posArr, targetArr, durationMs = 950) {
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const endPos = new THREE.Vector3(...posArr);
  const endTarget = new THREE.Vector3(...targetArr);
  const startTime = performance.now();

  camAnim = { startPos, startTarget, endPos, endTarget, startTime, durationMs };
}

function applyCameraPreset(presetId, animate = true) {
  if (!currentSpec) return;
  const p = currentSpec.cameraPresets.find((x) => x.id === presetId);
  if (!p) return;

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === presetId);
  });

  if (animate) {
    flyCameraTo(p.pos, p.target, 900);
  } else {
    camera.position.set(...p.pos);
    controls.target.set(...p.target);
    controls.update();
  }
}

// ── Proiecția pinilor 3D pe ecran în fiecare frame ──────────────────────────
const _projVec = new THREE.Vector3();

function updateHotspotsScreenPositions() {
  if (!currentSpec || !pinsVisible) return;
  const rect = canvasWrap.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;

  currentSpec.hotspots.forEach((hs) => {
    const el = hotspotEls.get(hs.id);
    if (!el) return;
    _projVec.set(hs.pos[0], hs.pos[1], hs.pos[2]);
    _projVec.project(camera);

    if (_projVec.z > 1) {
      el.style.display = 'none';
      return;
    }
    const x = (_projVec.x * 0.5 + 0.5) * w;
    const y = (-_projVec.y * 0.5 + 0.5) * h;
    el.style.display = 'flex';
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  });
}

function animateLoop(now) {
  requestAnimationFrame(animateLoop);

  if (camAnim) {
    const t = Math.min(1, (now - camAnim.startTime) / camAnim.durationMs);
    // Ease out cubic
    const ease = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
    if (t >= 1) camAnim = null;
  } else if (isAutoRotate) {
    const angle = 0.0035;
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    camera.position.copy(controls.target).add(offset);
  }

  controls.update();
  renderer.render(scene, camera);
  updateHotspotsScreenPositions();
}

// ── Sunet sintetizat (WebAudio) pentru bătaia ceasului Helder ───────────────
let chimeTimer = null;
function playClockChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    // 3 bătăi grave de clopot de bronz + rotația acelor ceasului la ora 12:00
    if (currentModelInstance && currentModelInstance.setClockHands) {
      let step = 0;
      clearInterval(chimeTimer);
      chimeTimer = setInterval(() => {
        step += 1;
        currentModelInstance.setClockHands(10 + step * 0.1, 10 + step * 5);
        if (step >= 10) {
          currentModelInstance.setClockHands(12, 0);
          clearInterval(chimeTimer);
        }
      }, 90);
    }

    [0, 0.85, 1.7].forEach((delay) => {
      const t0 = ctx.currentTime + delay;
      // Armonice de clopot
      [523.25, 1046.5, 1568.0, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        const amp = idx === 0 ? 0.22 : 0.07 / idx;
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.exponentialRampToValueAtTime(amp, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 2.15);
      });
    });

    // Zboară camera la turnul cu ceas
    applyCameraPreset('clock-tower', true);
  } catch (err) {
    console.warn('WebAudio indisponibil:', err);
  }
}

// ── Randare UI: Bara de catalog, Overlays, Pini și Dosarul din dreapta ──────
function renderCatalogStrip(activeId) {
  const wrap = document.getElementById('catalog-pills');
  if (!wrap) return;
  wrap.innerHTML = '';
  const en = isEn();

  BUILDINGS_CATALOG.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isReady = item.status3d === 'ready';
    btn.className = `building-pill ${isReady ? '' : 'queued'} ${item.id === activeId ? 'active' : ''}`.trim();

    const title = isReady
      ? (en ? item.spec.name_en : item.spec.name)
      : (en ? item.name_en : item.name);

    const badgeText = isReady
      ? (en ? '3D Ready' : '3D Activ')
      : (en ? `Queue #${item.order}` : `În lucru #${item.order}`);

    btn.innerHTML = `
      <span>${escapeHtml(title)}</span>
      <span class="pill-badge">${escapeHtml(badgeText)}</span>
    `;

    btn.addEventListener('click', () => {
      if (isReady) {
        loadBuilding3D(item);
      } else {
        openQueueModal(item);
      }
    });

    wrap.appendChild(btn);
  });
}

function renderStageOverlays() {
  if (!currentSpec) return;
  const en = isEn();
  document.getElementById('stage-eyebrow').textContent =
    `${en ? '3D Reconstruction · Disappeared in' : 'Reconstrucție 3D · Dispărută în'} ${currentSpec.demolished}`;
  document.getElementById('stage-title').textContent =
    en ? currentSpec.name_en : currentSpec.name;
  document.getElementById('stage-subtitle').textContent =
    en ? currentSpec.subtitle_en : currentSpec.subtitle;

  const presetsWrap = document.getElementById('camera-presets');
  presetsWrap.innerHTML = '';
  currentSpec.cameraPresets.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `preset-btn ${idx === 0 ? 'active' : ''}`;
    btn.dataset.preset = p.id;
    btn.textContent = en ? p.label_en : p.label;
    btn.addEventListener('click', () => applyCameraPreset(p.id, true));
    presetsWrap.appendChild(btn);
  });
}

function renderHotspotDOM() {
  hotspotsLayer.innerHTML = '';
  hotspotEls.clear();
  if (!currentSpec) return;
  const en = isEn();

  currentSpec.hotspots.forEach((hs) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hotspot-pin';
    btn.style.left = '0px';
    btn.style.top = '0px';
    btn.textContent = hs.num;
    btn.dataset.title = en ? hs.title_en : hs.title;
    btn.setAttribute('aria-label', en ? hs.title_en : hs.title);
    btn.addEventListener('click', () => selectHotspot(hs.id, true));
    hotspotsLayer.appendChild(btn);
    hotspotEls.set(hs.id, btn);
  });
}

function selectHotspot(hsId, fly = true) {
  if (!currentSpec) return;
  const hs = currentSpec.hotspots.find((x) => x.id === hsId);
  if (!hs) return;
  activeHotspotId = hsId;

  const en = isEn();
  hotspotEls.forEach((el, id) => {
    el.classList.toggle('active', id === hsId);
  });

  document.querySelectorAll('.pin-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.hsid === hsId);
  });

  const badgeEl = document.getElementById('active-pin-badge');
  const titleEl = document.getElementById('active-pin-title');
  const bodyEl = document.getElementById('active-pin-body');
  if (badgeEl) badgeEl.textContent = hs.num;
  if (titleEl) titleEl.textContent = en ? hs.title_en : hs.title;
  if (bodyEl) bodyEl.textContent = en ? hs.text_en : hs.text;

  if (fly && hs.camPos && hs.camTarget) {
    flyCameraTo(hs.camPos, hs.camTarget, 900);
  }
}

function renderDossier() {
  if (!currentSpec) return;
  const en = isEn();

  // Tabel specificații arhitecturale
  const specsGrid = document.getElementById('specs-grid');
  specsGrid.innerHTML = `
    <div class="spec-item">
      <span class="spec-label">${en ? 'Built' : 'Ridicată'}</span>
      <span class="spec-value">${escapeHtml(currentSpec.built)}</span>
    </div>
    <div class="spec-item">
      <span class="spec-label">${en ? 'Destroyed' : 'Distrusă'}</span>
      <span class="spec-value">${escapeHtml(currentSpec.demolished)}</span>
    </div>
    <div class="spec-item">
      <span class="spec-label">${en ? 'Style' : 'Stil arhitectural'}</span>
      <span class="spec-value">${escapeHtml(en ? currentSpec.style_en : currentSpec.style)}</span>
    </div>
    <div class="spec-item">
      <span class="spec-label">${en ? 'Est. Height' : 'Înălțime estimată'}</span>
      <span class="spec-value">${escapeHtml(currentSpec.height_m)}</span>
    </div>
    <div class="spec-item full">
      <span class="spec-label">${en ? 'Storeys & Volume' : 'Regim de înălțime'}</span>
      <span class="spec-value">${escapeHtml(currentSpec.regim)}</span>
    </div>
    <div class="spec-item full">
      <span class="spec-label">${en ? 'Owner' : 'Proprietar istoric'}</span>
      <span class="spec-value">${escapeHtml(currentSpec.owner)}</span>
    </div>
  `;

  // Chipsuri rapide pentru pini
  const miniNav = document.getElementById('pin-mini-nav');
  miniNav.innerHTML = '';
  currentSpec.hotspots.forEach((hs) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `pin-chip ${hs.id === activeHotspotId ? 'active' : ''}`;
    b.dataset.hsid = hs.id;
    const shortLabel = (en ? hs.title_en : hs.title).split('(')[0].trim();
    b.textContent = `#${hs.num} ${shortLabel.slice(0, 26)}`;
    b.addEventListener('click', () => selectHotspot(hs.id, true));
    miniNav.appendChild(b);
  });

  // Fotografii istorice de referință + buton de aliniere unghi 3D
  const photosWrap = document.getElementById('ref-photos-list');
  photosWrap.innerHTML = '';
  currentSpec.photos.forEach((ph) => {
    const card = document.createElement('div');
    card.className = 'ref-photo-card';
    const cap = en ? (ph.caption_en || ph.caption) : ph.caption;
    card.innerHTML = `
      <div class="ref-photo-img-wrap">
        <img src="${escapeHtml(ph.src)}" alt="${escapeHtml(cap)}" loading="lazy">
        <span class="ref-photo-zoom-badge">🔍 ${en ? 'Enlarge' : 'Mărește'}</span>
      </div>
      <div class="ref-photo-body">
        <p class="ref-photo-caption">${escapeHtml(cap)}</p>
        <button type="button" class="ref-photo-match-btn" data-preset="${escapeHtml(ph.presetId)}">
          📐 ${en ? 'Align 3D camera to photo angle' : 'Aliniază camera 3D cu unghiul fotografiei'}
        </button>
      </div>
    `;
    card.querySelector('.ref-photo-img-wrap').addEventListener('click', () => {
      openLightbox(ph.src, cap);
    });
    card.querySelector('.ref-photo-match-btn').addEventListener('click', () => {
      applyCameraPreset(ph.presetId, true);
    });
    photosWrap.appendChild(card);
  });

  // Descriere și citat de epocă
  document.getElementById('dossier-summary').textContent =
    en ? currentSpec.summary_en : currentSpec.summary;
  document.getElementById('dossier-quote').textContent =
    en ? currentSpec.quote_en : currentSpec.quote;

  const mapLink = document.getElementById('dossier-map-link');
  if (mapLink) {
    mapLink.href = `./index.html#${currentSpec.id}`;
  }
}

// ── Lightbox & Modal Coadă 3D ───────────────────────────────────────────────
function openLightbox(src, caption) {
  const lb = document.getElementById('photo-lightbox');
  document.getElementById('photo-lightbox-img').src = src;
  document.getElementById('photo-lightbox-caption').textContent = caption || '';
  lb.hidden = false;
}

function closeLightbox() {
  document.getElementById('photo-lightbox').hidden = true;
}

function openQueueModal(item) {
  const modal = document.getElementById('queue-modal');
  const en = isEn();
  document.getElementById('qm-img').src = item.image;
  document.getElementById('qm-badge').textContent =
    en ? `In 3D Queue · Step #${item.order} (${item.years})` : `În atelierul 3D · Etapa #${item.order} (${item.years})`;
  document.getElementById('qm-title').textContent = en ? item.name_en : item.name;
  document.getElementById('qm-desc').textContent = en ? item.blurb_en : item.blurb;
  document.getElementById('qm-map-link').href = `./index.html#${item.id}`;
  modal.hidden = false;
}

function closeQueueModal() {
  document.getElementById('queue-modal').hidden = true;
}

// ── Comutatoare Toolbar 3D (Zi/Noapte, Schiță, Pini, Auto-Rotație, Clopot) ──
function setupToolbarControls() {
  const btnNight = document.getElementById('btn-toggle-night');
  const btnWire = document.getElementById('btn-toggle-wireframe');
  const btnPins = document.getElementById('btn-toggle-pins');
  const btnRotate = document.getElementById('btn-toggle-rotate');
  const btnChime = document.getElementById('btn-chime');

  btnNight.addEventListener('click', () => {
    isNightMode = !isNightMode;
    btnNight.setAttribute('aria-pressed', String(isNightMode));
    stageEl.classList.toggle('night-mode', isNightMode);

    if (isNightMode) {
      hemiLight.intensity = 0.22;
      ambientLight.intensity = 0.18;
      sunLight.intensity = 0.28;
      sunLight.color.setHex(0x6e85b8);
    } else {
      hemiLight.intensity = 0.85;
      ambientLight.intensity = 0.45;
      sunLight.intensity = 1.65;
      sunLight.color.setHex(0xfff1d6);
    }
    if (currentModelInstance) {
      currentModelInstance.setNightMode(isNightMode);
    }
  });

  btnWire.addEventListener('click', () => {
    isWireframeMode = !isWireframeMode;
    btnWire.setAttribute('aria-pressed', String(isWireframeMode));
    stageEl.classList.toggle('blueprint-mode', isWireframeMode);
    if (currentModelInstance) {
      currentModelInstance.setWireframeMode(isWireframeMode);
    }
  });

  btnPins.addEventListener('click', () => {
    pinsVisible = !pinsVisible;
    btnPins.setAttribute('aria-pressed', String(pinsVisible));
    hotspotsLayer.style.display = pinsVisible ? 'block' : 'none';
  });

  btnRotate.addEventListener('click', () => {
    isAutoRotate = !isAutoRotate;
    btnRotate.setAttribute('aria-pressed', String(isAutoRotate));
  });

  btnChime.addEventListener('click', () => {
    playClockChime();
  });

  document.getElementById('photo-lightbox-close').addEventListener('click', closeLightbox);
  document.getElementById('photo-lightbox').addEventListener('click', (e) => {
    if (e.target.id === 'photo-lightbox') closeLightbox();
  });

  document.getElementById('qm-close').addEventListener('click', closeQueueModal);
  document.getElementById('queue-modal').addEventListener('click', (e) => {
    if (e.target.id === 'queue-modal') closeQueueModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLightbox();
      closeQueueModal();
    }
  });
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Re-randare la schimbarea limbii RO ↔ EN
window.__render3DPageI18n = function () {
  if (!currentSpec) return;
  renderCatalogStrip(currentSpec.id);
  renderStageOverlays();
  renderHotspotDOM();
  renderDossier();
  if (activeHotspotId) selectHotspot(activeHotspotId, false);
};

// ── Boot ────────────────────────────────────────────────────────────────────
initThreeScene();
setupToolbarControls();
loadBuilding3D(BUILDINGS_CATALOG[0]);
