import {
  KEYS,
  AI_EFFECT_META,
  MASK_SLIDERS,
  MASK_TYPE_LABELS,
  emptyParams,
  isNeutral,
  defaultEffects,
  normalizeEffectsList,
  emptyMaskAdjustments,
  isMaskAdjustmentActive,
  createMask,
  normalizeMasksList,
  sampleImageAt,
  applyMasks,
  drawMaskOverlay,
  analyze,
  binHistogram,
  autoParams,
  clampNatural,
  recommendMoods,
  applyAdjust,
  applyEffects,
  interpretAiCommand,
  geometryCanvas,
} from './engine.js';

const cfg = window.MOODLY || {};
const sliderDefs = Object.fromEntries((cfg.sliders || []).map((s) => [s.key, s]));
const moodsList = cfg.moods || [];
const presetsList = cfg.presets || [];

/* ================================================================== */
/* State                                                              */
/* ================================================================== */
const state = {
  img: null,
  file: null,
  originalName: cfg.photo?.original_name || '',
  photoId: cfg.photo?.id || null,
  mode: 'otomatis', // 'otomatis' | 'mood' | 'manual' | 'masking'
  moodId: moodsList[0]?.id || null,
  intensity: 100,
  naturalGuard: false,
  params: emptyParams(),
  geo: { rotate: 0, ratio: 'free' },
  effects: defaultEffects(),
  masks: [],
  activeMaskId: null,
  maskPickerOpen: false,
  showMaskOverlay: true,
  brushMode: 'add',
  brushSize: 22,
  brushFeather: 55,
  refineMode: null, // null | 'add' | 'erase'
  refineSize: 18,
  refineFeather: 45,
  maskSeq: 0,
  zoomed: false,
  showingBefore: false,
  baseCanvas: null,
  baseData: null,
  preMaskCanvas: null,
  preMaskSig: '',
  origStats: null,
  lastAutoChanges: [],
  lastAutoDiagnosis: '',
  history: [],
  future: [],
  pendingModePick: 'otomatis',
  pendingInitial: null,
  exportFmt: 'image/jpeg',
  exportExt: 'jpg',
  exportQuality: 0.9,
  histChart: null,
  dirty: false,
  savingDraft: false,
  pendingResave: false,
  autoSaveTimer: null,
};

const $ = (id) => document.getElementById(id);
const canvas = $('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

/* ================================================================== */
/* Helpers                                                            */
/* ================================================================== */
function toast(type, msg, action = null) {
  if (window.moodlyToast) window.moodlyToast(type, msg, action);
}

function fmtSigned(v) {
  const n = Math.round(Number(v) || 0);
  return n > 0 ? `+${n}` : `${n}`;
}

function setRangeFill(input) {
  if (!input) return;
  const min = Number(input.min ?? 0);
  const max = Number(input.max ?? 100);
  const val = Number(input.value ?? 0);
  const pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
  input.style.setProperty('--pct', `${pct.toFixed(1)}%`);
}

function activeEffectiveParams() {
  return state.naturalGuard ? clampNatural(state.params, cfg.rules || {}) : { ...state.params };
}

function findEffect(type) {
  return state.effects.find((e) => e.type === type) || null;
}

function upsertEffect(patch) {
  const meta = AI_EFFECT_META[patch.type];
  if (!meta) return null;
  const existing = findEffect(patch.type);
  if (existing) {
    if (typeof patch.strength === 'number') existing.strength = patch.strength;
    if (typeof patch.x === 'number') existing.x = patch.x;
    if (typeof patch.y === 'number') existing.y = patch.y;
    return existing;
  }
  const item = {
    id: `${patch.type}-${Date.now()}`,
    type: patch.type,
    label: patch.label || meta.label,
    strength: typeof patch.strength === 'number' ? patch.strength : meta.defaultStrength,
    ...(patch.type === 'sunlight' ? { x: patch.x ?? 0.16, y: patch.y ?? 0.14 } : {}),
  };
  state.effects.push(item);
  return item;
}

function removeEffect(type, { silent = false } = {}) {
  const existing = findEffect(type);
  if (!existing) return;
  state.effects = state.effects.filter((e) => e.type !== type);
  pushHistory();
  syncAllUI();
  renderCanvas(true);
  markDirty();
  if (!silent) toast('info', `Efek ${existing.label} dihapus.`);
}

function clearAllEffects() {
  if (!state.effects.length) return;
  state.effects = [];
  pushHistory();
  syncAllUI();
  renderCanvas(true);
  markDirty();
  toast('info', 'Semua efek AI dihapus.');
}

function dbSafeMode() {
  return ['otomatis', 'mood', 'manual'].includes(state.mode) ? state.mode : 'manual';
}

function cloneMasks(list) {
  try {
    return JSON.parse(JSON.stringify(list || []));
  } catch {
    return [];
  }
}

function getActiveMask() {
  return state.masks.find((m) => m.id === state.activeMaskId) || null;
}

function isBrushMaskActive() {
  return Boolean(state.img && state.mode === 'masking' && !state.maskPickerOpen && getActiveMask()?.type === 'brush');
}

function isRefineBrushActive() {
  const m = getActiveMask();
  return Boolean(
    state.img
    && state.mode === 'masking'
    && !state.maskPickerOpen
    && m
    && m.type !== 'brush'
    && (state.refineMode === 'add' || state.refineMode === 'erase'),
  );
}

function isAnyBrushActive() {
  return isBrushMaskActive() || isRefineBrushActive();
}

function isCanvasPickMaskActive() {
  const t = getActiveMask()?.type;
  return Boolean(
    state.img
    && state.mode === 'masking'
    && !state.maskPickerOpen
    && (t === 'object' || t === 'color_range' || t === 'luminance_range' || t === 'depth_range'),
  );
}

function isGradientDrawActive() {
  const m = getActiveMask();
  return Boolean(
    state.img
    && state.mode === 'masking'
    && !state.maskPickerOpen
    && m
    && (m.type === 'linear' || m.type === 'radial')
    && m.placed === false,
  );
}

function getMaskSourceCanvas() {
  return state.preMaskCanvas || state.baseCanvas;
}

function rgbToHex(col) {
  const c = col || { r: 210, g: 120, b: 85 };
  const h = (n) => Math.max(0, Math.min(255, Math.round(n || 0))).toString(16).padStart(2, '0');
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`.toUpperCase();
}

function addMask(type) {
  if (!requirePhotoOrPrompt()) return;
  state.maskSeq = Math.max(state.maskSeq, state.masks.length) + 1;
  const mask = createMask(type, state.maskSeq, getMaskSourceCanvas());
  state.masks.push(mask);
  state.activeMaskId = mask.id;
  state.maskPickerOpen = false;
  state.refineMode = null;
  state.showMaskOverlay = true;
  pushHistory();
  syncAllUI();
  renderCanvas(true);
  markDirty();
  const hints = {
    subject: 'Subjek otomatis diseleksi rapi mengikuti kontur objek. Geser slider di bawah untuk mengedit subjek saja.',
    sky: 'Langit otomatis diseleksi. Atur warna, terang, atau kontras langit hingga ±100.',
    background: 'Latar Belakang otomatis diseleksi rapi. Coba naikkan Blur / Latar Lembut atau turunkan Terang.',
    landscape: 'Area Lanskap diseleksi. Pilih Semua, Vegetasi, Air, atau Tanah.',
    object: 'Mode Objek aktif. Klik langsung pada objek di foto untuk menyeleksinya.',
    brush: 'Brush aktif. Usap langsung di atas foto untuk menandai area.',
    linear: 'Klik dan seret langsung di atas foto untuk menarik Gradien Linier sesuai arah yang diinginkan.',
    radial: 'Klik dan seret langsung di atas foto untuk membentuk Gradien Radial, lalu bisa kamu putar arahnya.',
    color_range: 'Rentang Warna aktif. Klik warna di foto (pipet) untuk memilih warna target.',
    luminance_range: 'Rentang Luminans ditambahkan. Pilih Bayangan/Midtone/Sorotan atau klik foto.',
    depth_range: 'Rentang Kedalaman ditambahkan. Pilih Depan/Tengah/Belakang atau klik foto.',
    people: 'Deteksi Orang aktif. Pilih Seluruh Orang, Kulit, atau Wajah.',
  };
  toast('info', hints[type] || 'Area masking ditambahkan.');
}

function selectMask(id) {
  state.activeMaskId = id;
  state.maskPickerOpen = false;
  state.refineMode = null;
  state.showMaskOverlay = true;
  syncMaskPanel();
  renderCanvas(false);
}

function toggleMaskVisibility(id) {
  const target = state.masks.find((m) => m.id === id);
  if (!target) return;
  target.visible = target.visible === false;
  pushHistory();
  syncMaskPanel();
  renderCanvas(true);
  markDirty();
}

function removeMask(id) {
  const target = state.masks.find((m) => m.id === id);
  if (!target) return;
  state.masks = state.masks.filter((m) => m.id !== id);
  if (state.activeMaskId === id) {
    state.activeMaskId = state.masks[0]?.id || null;
  }
  pushHistory();
  syncAllUI();
  renderCanvas(true);
  markDirty();
  toast('info', `${target.name} dihapus.`);
}

function clearAllMasks() {
  if (!state.masks.length) return;
  state.masks = [];
  state.activeMaskId = null;
  pushHistory();
  syncAllUI();
  renderCanvas(true);
  markDirty();
  toast('info', 'Semua area masking dihapus.');
}

function buildAiAnalysisPayload() {
  const sun = findEffect('sunlight');
  const glow = findEffect('glow');
  return {
    diagnosis: state.lastAutoDiagnosis || null,
    changes: state.lastAutoChanges || [],
    sunlight: sun && sun.strength > 0 ? { enabled: true, x: sun.x, y: sun.y, strength: sun.strength } : null,
    glow: glow ? glow.strength : 0,
    ai_effects: state.effects.filter((e) => Number(e.strength) > 0),
    masks: cloneMasks(state.masks),
  };
}

function snapshotState() {
  return JSON.stringify({
    mode: state.mode,
    moodId: state.moodId,
    intensity: state.intensity,
    naturalGuard: state.naturalGuard,
    params: state.params,
    geo: state.geo,
    effects: state.effects,
    masks: state.masks,
    activeMaskId: state.activeMaskId,
  });
}

function pushHistory() {
  const snap = snapshotState();
  if (state.history[state.history.length - 1] === snap) return;
  state.history.push(snap);
  if (state.history.length > 40) state.history.shift();
  state.future = [];
  updateUndoButtons();
}

function restoreSnapshot(snap) {
  const data = JSON.parse(snap);
  state.mode = data.mode;
  state.moodId = data.moodId;
  state.intensity = data.intensity;
  state.naturalGuard = Boolean(data.naturalGuard);
  state.params = { ...emptyParams(), ...data.params };
  state.geo = { rotate: 0, ratio: 'free', ...data.geo };
  state.effects = normalizeEffectsList(data.effects);
  state.masks = normalizeMasksList(data.masks);
  state.activeMaskId = data.activeMaskId && state.masks.some((m) => m.id === data.activeMaskId)
    ? data.activeMaskId
    : (state.masks[0]?.id || null);
  state.maskSeq = Math.max(state.maskSeq, state.masks.length);
  rebuildBase();
  setMode(state.mode, { applyDefaults: false });
  syncAllUI();
  renderCanvas();
  markDirty();
}

function updateUndoButtons() {
  const btnUndo = $('btnUndo');
  const btnRedo = $('btnRedo');
  if (btnUndo) btnUndo.disabled = state.history.length <= 1;
  if (btnRedo) btnRedo.disabled = state.future.length === 0;
}

function setStatusText(text) {
  const el = $('saveStatusText');
  if (el) el.textContent = text;
}

function fmtTimeNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function syncEditorUrl(photoId) {
  try {
    const base = photoId && cfg.routes?.editorOpenBase
      ? `${cfg.routes.editorOpenBase}/${photoId}`
      : (cfg.routes?.editor || '/editor');
    if (window.location.href !== base) {
      window.history.replaceState(null, '', base);
    }
  } catch {
    // ignore history errors
  }
}

/* ---------------- Local IndexedDB Recovery (Anti-Hilang Saat Refresh) ---------------- */
const LOCAL_DB_NAME = 'moodly_autosave_db';
const LOCAL_STORE = 'drafts';
const LOCAL_KEY = 'active_editor_draft';

function openLocalDraftDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('No IndexedDB')); return; }
    const req = indexedDB.open(LOCAL_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(LOCAL_STORE)) {
        req.result.createObjectStore(LOCAL_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveLocalRecovery() {
  if (!state.img) return false;
  try {
    const blob = await ensureUploadableOriginalBlob();
    if (!blob) return false;
    const db = await openLocalDraftDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(LOCAL_STORE, 'readwrite');
      tx.objectStore(LOCAL_STORE).put({
        blob,
        originalName: state.originalName || 'foto-moodly.jpg',
        mode: state.mode,
        moodId: state.moodId,
        intensity: state.intensity,
        naturalGuard: state.naturalGuard,
        params: { ...state.params },
        geo: { ...state.geo },
        effects: state.effects.map((e) => ({ ...e })),
        masks: cloneMasks(state.masks),
        lastAutoDiagnosis: state.lastAutoDiagnosis || '',
        lastAutoChanges: state.lastAutoChanges || [],
        savedAt: Date.now(),
      }, LOCAL_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

async function loadLocalRecovery() {
  try {
    const db = await openLocalDraftDb();
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(LOCAL_STORE, 'readonly');
      const req = tx.objectStore(LOCAL_STORE).get(LOCAL_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record || !record.blob) return null;
    // Abaikan recovery yang lebih tua dari 7 hari
    if (Date.now() - (record.savedAt || 0) > 7 * 24 * 60 * 60 * 1000) return null;
    return record;
  } catch {
    return null;
  }
}

async function clearLocalRecovery() {
  try {
    const db = await openLocalDraftDb();
    await new Promise((resolve) => {
      const tx = db.transaction(LOCAL_STORE, 'readwrite');
      tx.objectStore(LOCAL_STORE).delete(LOCAL_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}

function scheduleAutoSave(delay = 1200) {
  if (!state.img) return;
  if (state.autoSaveTimer) clearTimeout(state.autoSaveTimer);
  state.autoSaveTimer = setTimeout(async () => {
    state.autoSaveTimer = null;
    if (!state.img || !state.dirty) return;
    if (cfg.auth) {
      await saveDraft({ silent: true, isAutoSave: true });
    } else {
      const ok = await saveLocalRecovery();
      if (ok) {
        state.dirty = false;
        storePendingGuestDraft();
        setStatusText(`Tersimpan otomatis di browser · ${fmtTimeNow()}`);
      }
    }
  }, delay);
}

function flushAutoSaveOnExit() {
  if (!state.img || !state.dirty) return;
  if (cfg.auth && state.photoId) {
    // Keepalive fetch ringan (< 4 KB) agar perubahan 1 detik terakhir tetap tersimpan saat refresh/tutup tab
    try {
      const fd = new FormData();
      const safeMode = dbSafeMode();
      fd.append('photo_id', String(state.photoId));
      fd.append('original_name', state.originalName);
      fd.append('mode', safeMode);
      if (safeMode === 'mood' && state.moodId) {
        fd.append('mood_id', String(state.moodId));
        fd.append('mood_intensity', String(state.intensity));
      }
      fd.append('adjustments', JSON.stringify(activeEffectiveParams()));
      fd.append('ai_analysis', JSON.stringify(buildAiAnalysisPayload()));
      if (state.geo.ratio && state.geo.ratio !== 'free') {
        fd.append('crop_ratio', state.geo.ratio);
      }
      fd.append('rotation', String(state.geo.rotate || 0));
      fetch(cfg.routes.save, {
        method: 'POST',
        headers: { 'X-CSRF-TOKEN': cfg.csrf, Accept: 'application/json' },
        body: fd,
        keepalive: true,
      });
    } catch {
      // ignore network abort on unload
    }
  } else {
    saveLocalRecovery();
    storePendingGuestDraft();
  }
}

function markDirty({ delay = 1200 } = {}) {
  if (!state.img) return;
  state.dirty = true;
  setStatusText(cfg.auth ? 'Menyimpan otomatis...' : 'Menyimpan otomatis di browser...');
  scheduleAutoSave(delay);
}

/* ================================================================== */
/* Modals                                                             */
/* ================================================================== */
function openModal(id) {
  document.querySelectorAll('.m-modal-backdrop.is-open').forEach((m) => m.classList.remove('is-open'));
  const el = $(id);
  if (el) el.classList.add('is-open');
}

function closeModals() {
  document.querySelectorAll('.m-modal-backdrop.is-open').forEach((m) => m.classList.remove('is-open'));
}

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', closeModals);
});
document.querySelectorAll('.m-modal-backdrop').forEach((bd) => {
  bd.addEventListener('click', (e) => {
    if (e.target === bd) closeModals();
  });
});

/* ================================================================== */
/* Canvas Pipeline                                                    */
/* ================================================================== */
function rebuildBase() {
  if (!state.img) return;
  const maxDim = window.innerWidth < 768 ? 900 : 1200;
  state.baseCanvas = geometryCanvas(state.img, state.geo, maxDim);
  canvas.width = state.baseCanvas.width;
  canvas.height = state.baseCanvas.height;
  const bctx = state.baseCanvas.getContext('2d', { willReadFrequently: true });
  state.baseData = bctx.getImageData(0, 0, canvas.width, canvas.height);
  state.preMaskCanvas = null;
  state.preMaskSig = '';
  state.origStats = analyze(state.baseData);
}

let renderQueued = false;
function scheduleRender(updateHist = true) {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderCanvas(updateHist);
  });
}

function renderCanvas(updateHist = true, { suppressMaskOverlay = false } = {}) {
  if (!state.baseData) return;

  if (state.showingBefore) {
    ctx.putImageData(state.baseData, 0, 0);
    updateEffectOverlayUI(true);
    updateMaskOverlayUI(true);
    return;
  }

  const effParams = activeEffectiveParams();
  const cloned = new ImageData(
    new Uint8ClampedArray(state.baseData.data),
    state.baseData.width,
    state.baseData.height,
  );
  applyAdjust(cloned, effParams);
  ctx.putImageData(cloned, 0, 0);

  const globalSig = JSON.stringify(effParams);
  if (
    !state.preMaskCanvas
    || state.preMaskCanvas.width !== canvas.width
    || state.preMaskCanvas.height !== canvas.height
    || state.preMaskSig !== globalSig
  ) {
    const pm = document.createElement('canvas');
    pm.width = canvas.width;
    pm.height = canvas.height;
    pm.getContext('2d').putImageData(cloned, 0, 0);
    state.preMaskCanvas = pm;
    state.preMaskSig = globalSig;
  }

  applyMasks(ctx, canvas.width, canvas.height, state.masks, state.preMaskCanvas);
  applyEffects(ctx, canvas.width, canvas.height, state.effects);

  if (updateHist && state.origStats) {
    const editedData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const afterStats = analyze(editedData);
    renderHistogram(state.origStats.hist, afterStats.hist);
  }

  if (!suppressMaskOverlay && state.mode === 'masking' && !state.maskPickerOpen && state.showMaskOverlay) {
    const activeMask = getActiveMask();
    if (activeMask && activeMask.visible !== false) {
      drawMaskOverlay(ctx, canvas.width, canvas.height, activeMask, state.preMaskCanvas);
    }
  }

  updateEffectOverlayUI(false);
  updateMaskOverlayUI(false);
}

async function withCleanCanvas(fn) {
  const needsClean = Boolean(
    state.baseData
    && state.mode === 'masking'
    && state.showMaskOverlay
    && getActiveMask()?.visible !== false
    && !state.showingBefore,
  );
  if (needsClean) renderCanvas(false, { suppressMaskOverlay: true });
  try {
    return await fn();
  } finally {
    if (needsClean) renderCanvas(false);
  }
}

function updateMaskOverlayUI(hide) {
  const stage = $('photoStage');
  const maskHandle = $('maskHandle');
  const rotateHandle = $('maskRotateHandle');
  const guideSvg = $('maskGuideSvg');
  const paintHint = $('maskPaintHint');
  const paintHintText = $('maskPaintHintText');
  const brushCursor = $('brushCursor');
  const holdLabel = $('holdBeforeLabel');
  const activeMask = getActiveMask();
  const inMasking = Boolean(!hide && state.img && state.mode === 'masking' && !state.maskPickerOpen && activeMask);
  const refining = Boolean(inMasking && activeMask.type !== 'brush' && (state.refineMode === 'add' || state.refineMode === 'erase'));
  const brushing = Boolean(inMasking && (activeMask.type === 'brush' || refining));
  const drawingGrad = Boolean(inMasking && !refining && (activeMask.type === 'linear' || activeMask.type === 'radial') && activeMask.placed === false);
  const picking = Boolean(
    inMasking
    && !refining
    && (drawingGrad || activeMask.type === 'object' || activeMask.type === 'color_range' || activeMask.type === 'luminance_range' || activeMask.type === 'depth_range'),
  );

  stage?.classList.toggle('is-brushing', brushing);
  stage?.classList.toggle('is-picking', picking);
  if (!brushing && brushCursor) brushCursor.style.display = 'none';

  if (paintHint) {
    paintHint.classList.toggle('is-visible', brushing || picking);
    if (paintHintText) {
      if (refining) {
        paintHintText.textContent = state.refineMode === 'erase'
          ? 'Kurangi masking: usap area yang ingin dihapus'
          : 'Tambah masking: usap area yang ingin ditambahkan';
      } else if (brushing) {
        paintHintText.textContent = state.brushMode === 'erase'
          ? 'Brush (Hapus): usap foto untuk mengurangi area'
          : 'Brush (Tambah): usap foto untuk menandai area';
      } else if (drawingGrad && activeMask.type === 'linear') {
        paintHintText.textContent = 'Klik & seret di foto untuk menarik Gradien Linier';
      } else if (drawingGrad && activeMask.type === 'radial') {
        paintHintText.textContent = 'Klik & seret di foto untuk membentuk Gradien Radial';
      } else if (activeMask?.type === 'object') {
        paintHintText.textContent = 'Klik objek di foto untuk menyeleksinya';
      } else if (activeMask?.type === 'color_range') {
        paintHintText.textContent = 'Pipet Warna: klik warna pada foto';
      } else if (activeMask?.type === 'luminance_range') {
        paintHintText.textContent = 'Pipet Luminans: klik area kecerahan pada foto';
      } else if (activeMask?.type === 'depth_range') {
        paintHintText.textContent = 'Pipet Kedalaman: klik bidang dekat/jauh pada foto';
      }
    }
  }

  if (holdLabel && !state.showingBefore) {
    holdLabel.textContent = (brushing || picking)
      ? 'Tahan tombol ini untuk lihat asli'
      : 'Tahan foto untuk lihat aslinya';
  }

  const gradPlaced = Boolean(inMasking && (activeMask.type === 'radial' || activeMask.type === 'linear') && activeMask.placed !== false);
  const showHandle = Boolean(
    inMasking
    && (gradPlaced || activeMask.type === 'object' || activeMask.type === 'color_range'),
  );

  if (maskHandle) {
    maskHandle.classList.toggle('is-visible', showHandle);
    if (showHandle) {
      maskHandle.style.left = `${((activeMask.x ?? 0.5) * 100).toFixed(1)}%`;
      maskHandle.style.top = `${((activeMask.y ?? 0.5) * 100).toFixed(1)}%`;
    }
  }

  if (rotateHandle) {
    rotateHandle.classList.toggle('is-visible', gradPlaced);
  }
  if (guideSvg) {
    guideSvg.classList.toggle('is-visible', gradPlaced);
    if (!gradPlaced) {
      guideSvg.innerHTML = '';
    } else if (canvas.width && canvas.height) {
      const w = canvas.width;
      const h = canvas.height;
      const sw = Math.max(1.5, Math.min(w, h) * 0.0024);
      const dash = `${(sw * 4).toFixed(1)} ${(sw * 3).toFixed(1)}`;
      guideSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);

      const cx = (activeMask.x ?? 0.5) * w;
      const cy = (activeMask.y ?? 0.5) * h;

      if (activeMask.type === 'linear') {
        const rad = ((activeMask.angle ?? 90) * Math.PI) / 180;
        const ux = Math.cos(rad);
        const uy = Math.sin(rad);
        const halfLen = Math.max(4, ((activeMask.span ?? 28) / 100) * Math.min(w, h) * 0.75);
        const x0 = cx - ux * halfLen;
        const y0 = cy - uy * halfLen;
        const x1 = cx + ux * halfLen;
        const y1 = cy + uy * halfLen;
        const px = -uy;
        const py = ux;
        const L = Math.hypot(w, h);

        const mkLine = (mx, my, dashed = false, opacity = 0.85) => `
          <line x1="${(mx - px * L).toFixed(1)}" y1="${(my - py * L).toFixed(1)}"
                x2="${(mx + px * L).toFixed(1)}" y2="${(my + py * L).toFixed(1)}"
                stroke="rgba(20,17,15,0.45)" stroke-width="${(sw * 1.9).toFixed(1)}"
                ${dashed ? `stroke-dasharray="${dash}"` : ''} />
          <line x1="${(mx - px * L).toFixed(1)}" y1="${(my - py * L).toFixed(1)}"
                x2="${(mx + px * L).toFixed(1)}" y2="${(my + py * L).toFixed(1)}"
                stroke="rgba(255,255,255,${opacity})" stroke-width="${sw.toFixed(1)}"
                ${dashed ? `stroke-dasharray="${dash}"` : ''} />
        `;
        guideSvg.innerHTML = `
          ${mkLine(x0, y0, false, 0.88)}
          ${mkLine(cx, cy, true, 0.92)}
          ${mkLine(x1, y1, false, 0.65)}
          <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"
                stroke="#FFFFFF" stroke-width="${(sw * 2.1).toFixed(1)}" />
          <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"
                stroke="#E8613C" stroke-width="${(sw * 1.25).toFixed(1)}" />
        `;
        if (rotateHandle) {
          const rxPct = Math.max(4, Math.min(96, (x1 / w) * 100));
          const ryPct = Math.max(4, Math.min(96, (y1 / h) * 100));
          rotateHandle.style.left = `${rxPct.toFixed(1)}%`;
          rotateHandle.style.top = `${ryPct.toFixed(1)}%`;
        }
      } else if (activeMask.type === 'radial') {
        const radX = Math.max(8, ((activeMask.rx ?? activeMask.radius ?? 30) / 100) * w);
        const radY = Math.max(8, ((activeMask.ry ?? activeMask.radius ?? 22) / 100) * h);
        const ang = activeMask.angle ?? 0;
        const rad = (ang * Math.PI) / 180;
        const innerR = Math.max(0.06, 1 - ((activeMask.feather ?? 55) / 100) * 0.94);
        const hx = cx + Math.sin(rad) * radY;
        const hy = cy - Math.cos(rad) * radY;

        guideSvg.innerHTML = `
          <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${radX.toFixed(1)}" ry="${radY.toFixed(1)}"
                   transform="rotate(${ang} ${cx.toFixed(1)} ${cy.toFixed(1)})"
                   fill="none" stroke="rgba(20,17,15,0.45)" stroke-width="${(sw * 2).toFixed(1)}" stroke-dasharray="${dash}" />
          <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${radX.toFixed(1)}" ry="${radY.toFixed(1)}"
                   transform="rotate(${ang} ${cx.toFixed(1)} ${cy.toFixed(1)})"
                   fill="none" stroke="rgba(255,255,255,0.92)" stroke-width="${sw.toFixed(1)}" stroke-dasharray="${dash}" />
          <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(radX * innerR).toFixed(1)}" ry="${(radY * innerR).toFixed(1)}"
                   transform="rotate(${ang} ${cx.toFixed(1)} ${cy.toFixed(1)})"
                   fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="${(sw * 0.85).toFixed(1)}" />
          <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}"
                stroke="#FFFFFF" stroke-width="${(sw * 2).toFixed(1)}" />
          <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}"
                stroke="#E8613C" stroke-width="${(sw * 1.2).toFixed(1)}" />
        `;
        if (rotateHandle) {
          const rxPct = Math.max(4, Math.min(96, (hx / w) * 100));
          const ryPct = Math.max(4, Math.min(96, (hy / h) * 100));
          rotateHandle.style.left = `${rxPct.toFixed(1)}%`;
          rotateHandle.style.top = `${ryPct.toFixed(1)}%`;
        }
      }
    }
  }
}

function updateEffectOverlayUI(hide) {
  const sun = findEffect('sunlight');
  const sunOn = !hide && !!sun && sun.strength > 0;
  const activeEffects = hide ? [] : state.effects.filter((e) => Number(e.strength) > 0);

  const handle = $('sunHandle');
  if (handle) {
    handle.classList.toggle('is-visible', sunOn);
    if (sunOn) {
      handle.style.left = `${(sun.x * 100).toFixed(1)}%`;
      handle.style.top = `${(sun.y * 100).toFixed(1)}%`;
    }
  }

  const badge = $('effectBadge');
  const badgeText = $('effectBadgeText');
  if (badge && badgeText) {
    if (activeEffects.length === 1) {
      badge.classList.add('is-visible');
      badgeText.textContent = `${activeEffects[0].label} · ${activeEffects[0].strength}%`;
    } else if (activeEffects.length > 1) {
      badge.classList.add('is-visible');
      badgeText.textContent = `${activeEffects.length} Efek AI aktif`;
    } else {
      badge.classList.remove('is-visible');
    }
  }
}

function renderHistogram(beforeHist, afterHist) {
  const el = $('histChart');
  if (!el || !window.Chart) return;
  const beforeBins = binHistogram(beforeHist, 28);
  const afterBins = binHistogram(afterHist, 28);
  const labels = beforeBins.map((_, i) => i);

  if (state.histChart) {
    state.histChart.data.datasets[0].data = beforeBins;
    state.histChart.data.datasets[1].data = afterBins;
    state.histChart.update('none');
    return;
  }

  state.histChart = new window.Chart(el.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Sebelum',
          data: beforeBins,
          borderColor: '#C8B8A2',
          backgroundColor: 'rgba(217, 202, 179, 0.45)',
          borderWidth: 1.5,
          fill: true,
          tension: 0.35,
          pointRadius: 0,
        },
        {
          label: 'Sesudah',
          data: afterBins,
          borderColor: '#E8613C',
          backgroundColor: 'rgba(232, 97, 60, 0.28)',
          borderWidth: 2,
          fill: true,
          tension: 0.35,
          pointRadius: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: {
        x: { display: false },
        y: { display: false, beginAtZero: true },
      },
    },
  });
}

/* ================================================================== */
/* Mode Switching & UI Sync                                           */
/* ================================================================== */
function setMode(mode, { applyDefaults = false, animateAuto = false } = {}) {
  const normalized = mode === 'auto' ? 'otomatis' : mode;
  state.mode = normalized;

  document.querySelectorAll('[data-mode-tab]').forEach((btn) => {
    const active = btn.dataset.modeTab === normalized;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  document.querySelectorAll('[data-pane]').forEach((pane) => {
    pane.classList.toggle('is-active', pane.dataset.pane === normalized);
  });

  if (normalized === 'otomatis' && applyDefaults) {
    runAutoAnalysis({ withOverlay: animateAuto });
  } else if (normalized === 'mood') {
    buildMoodPreviews();
    if (applyDefaults && state.moodId) {
      applyMood(state.moodId, state.intensity, { recordHistory: true });
    } else {
      syncMoodPanel();
    }
  } else if (normalized === 'manual') {
    syncManualPanel();
  } else if (normalized === 'masking') {
    syncMaskPanel();
  }

  if (state.baseData && !(normalized === 'otomatis' && applyDefaults) && !(normalized === 'mood' && applyDefaults)) {
    renderCanvas(false);
  }
}

function runAutoAnalysis({ withOverlay = true } = {}) {
  if (!state.origStats) return;
  const finish = () => {
    const t0 = performance.now();
    const res = autoParams(state.origStats, cfg.rules || {});
    state.params = { ...emptyParams(), ...res.params };
    state.lastAutoChanges = res.changes;
    state.lastAutoDiagnosis = res.diagnosis;
    const elapsed = Math.max(0.4, ((performance.now() - t0) / 1000) + 0.5).toFixed(1).replace('.', ',');
    const titleEl = $('autoStatusTitle');
    if (titleEl) titleEl.textContent = `AI selesai menganalisis · ${elapsed} detik`;
    pushHistory();
    syncAllUI();
    renderCanvas(true);
    markDirty();
  };

  if (!withOverlay) {
    finish();
    return;
  }

  const overlay = $('analyzingOverlay');
  const bar = $('analyzingBar');
  const steps = overlay ? overlay.querySelectorAll('[data-analyze-step]') : [];
  if (!overlay || !bar) {
    finish();
    return;
  }

  overlay.classList.add('is-show');
  bar.style.width = '18%';
  steps.forEach((s, i) => s.classList.toggle('opacity-50', i > 0));

  setTimeout(() => {
    bar.style.width = '58%';
    if (steps[1]) steps[1].classList.remove('opacity-50');
  }, 240);

  setTimeout(() => {
    bar.style.width = '94%';
    if (steps[2]) steps[2].classList.remove('opacity-50');
  }, 480);

  setTimeout(() => {
    bar.style.width = '100%';
    finish();
    overlay.classList.remove('is-show');
    bar.style.width = '0%';
  }, 720);
}

function applyMood(moodId, intensity = 100, { recordHistory = false } = {}) {
  if (!requirePhotoOrPrompt()) return;
  const mood = moodsList.find((m) => Number(m.id) === Number(moodId));
  if (!mood) return;
  state.moodId = mood.id;
  state.intensity = Number(intensity);
  const p = emptyParams();
  const recipe = mood.recipe || {};
  for (const k of KEYS) {
    if (recipe[k]) p[k] = Math.round(recipe[k] * (state.intensity / 100));
  }
  state.params = p;
  if (recordHistory) pushHistory();
  syncAllUI();
  scheduleRender(true);
  markDirty();
}

function buildMoodPreviews() {
  if (!state.baseCanvas || moodsList.length === 0) return;

  const recIds = state.origStats ? recommendMoods(state.origStats, moodsList) : moodsList.slice(0, 2).map((m) => m.id);
  const recMoods = recIds.map((id) => moodsList.find((m) => m.id === id)).filter(Boolean);
  const otherMoods = moodsList.filter((m) => !recIds.includes(m.id));

  const thumbW = 190;
  const thumbH = Math.max(100, Math.round((state.baseCanvas.height / state.baseCanvas.width) * thumbW));
  const tmp = document.createElement('canvas');
  tmp.width = thumbW;
  tmp.height = thumbH;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(state.baseCanvas, 0, 0, thumbW, thumbH);
  const thumbData = tctx.getImageData(0, 0, thumbW, thumbH);

  const recWrap = $('recommendedMoods');
  if (recWrap) {
    recWrap.innerHTML = '';
    recMoods.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `m-mood-tile ${Number(state.moodId) === Number(m.id) ? 'is-selected' : ''}`;
      btn.dataset.moodId = m.id;

      const media = document.createElement('div');
      media.className = 'm-mood-tile-media';

      const tc = document.createElement('canvas');
      tc.width = thumbW;
      tc.height = thumbH;
      const cloned = new ImageData(new Uint8ClampedArray(thumbData.data), thumbW, thumbH);
      applyAdjust(cloned, { ...emptyParams(), ...(m.recipe || {}) });
      tc.getContext('2d').putImageData(cloned, 0, 0);
      media.appendChild(tc);

      const check = document.createElement('span');
      check.className = 'm-mood-tile-check';
      check.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
      media.appendChild(check);

      const label = document.createElement('div');
      label.className = 'd-flex align-items-center gap-2 px-1';
      label.innerHTML = `<span class="m-mood-dot" style="background:${m.color || '#E8613C'}; width:10px; height:10px"></span><span class="fw-bold" style="font-size:13.5px">${m.name}</span>`;

      btn.appendChild(media);
      btn.appendChild(label);
      btn.addEventListener('click', () => applyMood(m.id, state.intensity, { recordHistory: true }));
      recWrap.appendChild(btn);
    });
  }

  const otherWrap = $('otherMoods');
  if (otherWrap) {
    otherWrap.innerHTML = '';
    otherMoods.forEach((m) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `m-mood-chip ${Number(state.moodId) === Number(m.id) ? 'is-selected' : ''}`;
      chip.dataset.moodId = m.id;
      chip.innerHTML = `<span class="m-mood-dot" style="background:${m.color || '#E8613C'}"></span><span>${m.name}</span>`;
      chip.addEventListener('click', () => applyMood(m.id, state.intensity, { recordHistory: true }));
      otherWrap.appendChild(chip);
    });
  }
}

function syncAllUI() {
  syncAiEffectsPanel();
  syncAutoPanel();
  syncMoodPanel();
  syncManualPanel();
  syncMaskPanel();
  syncNaturalToggles();
  syncGeoToolbar();
  updateUndoButtons();
}

function syncMaskPanel() {
  const listBox = $('maskLayersBox');
  const pickerMenu = $('maskPickerMenu');
  const closePickerBtn = $('btnCloseMaskPicker');
  const editorBody = $('maskEditorBody');
  const resetBtn = $('btnResetMaskAdj');

  if (!getActiveMask() && state.masks.length) {
    state.activeMaskId = state.masks[0].id;
  }
  if (!state.masks.length) {
    state.maskPickerOpen = false;
  }
  const activeMask = getActiveMask();
  const showPicker = !state.masks.length || state.maskPickerOpen;

  if (resetBtn) resetBtn.disabled = !state.img || !activeMask;

  if (pickerMenu) {
    pickerMenu.classList.toggle('d-none', !showPicker);
  }
  if (closePickerBtn) {
    closePickerBtn.classList.toggle('d-none', !state.masks.length);
  }

  if (listBox) {
    if (!state.masks.length) {
      listBox.innerHTML = '';
    } else {
      const eyeOnSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
      const eyeOffSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
      const trashSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

      listBox.innerHTML = '';
      const hdr = document.createElement('div');
      hdr.className = 'd-flex align-items-center justify-content-between gap-2 mb-2';
      hdr.innerHTML = `
        <div class="d-flex align-items-center gap-2">
          <span class="fw-bold" style="font-size:13px">Area masking</span>
          <span class="m-mode-badge">${state.masks.length}</span>
        </div>
        <div class="d-flex align-items-center gap-2">
          ${state.masks.length >= 2 ? '<button type="button" class="btn btn-link p-0 text-decoration-none small fw-semibold" style="font-size:12px; color:var(--color-status-error)" data-clear-all-masks>Hapus semua</button>' : ''}
          <button type="button" class="m-btn m-btn-secondary m-btn-sm py-1 px-2" style="font-size:12px" data-toggle-mask-picker>
            <span>${state.maskPickerOpen ? 'Tutup menu' : '+ Buat baru'}</span>
          </button>
        </div>
      `;
      hdr.querySelector('[data-clear-all-masks]')?.addEventListener('click', clearAllMasks);
      hdr.querySelector('[data-toggle-mask-picker]')?.addEventListener('click', () => {
        state.maskPickerOpen = !state.maskPickerOpen;
        syncMaskPanel();
        renderCanvas(false);
      });
      listBox.appendChild(hdr);

      const stack = document.createElement('div');
      stack.className = 'd-flex flex-column gap-2';
      state.masks.forEach((m) => {
        const isSel = m.id === state.activeMaskId && !showPicker;
        const hidden = m.visible === false;
        const activeSliders = MASK_SLIDERS.filter((s) => Number(m.adjustments?.[s.key] || 0) !== 0).length;
        const row = document.createElement('div');
        row.className = `m-mask-layer-item ${isSel ? 'is-selected' : ''} ${hidden ? 'is-hidden-mask' : ''}`;
        row.innerHTML = `
          <div class="d-flex align-items-center gap-2 min-w-0 flex-fill">
            <span class="m-ai-layer-dot"></span>
            <div class="min-w-0">
              <div class="fw-semibold text-truncate" style="font-size:13px">${m.name}</div>
              <div style="font-size:11px; color:var(--color-text-muted)">
                ${MASK_TYPE_LABELS[m.type] || m.type}${m.invert ? ' · Terbalik' : ''}${activeSliders ? ` · ${activeSliders} slider` : ''}
              </div>
            </div>
          </div>
          <div class="d-flex align-items-center gap-1 flex-shrink-0">
            <button type="button" class="m-ai-layer-del" data-mask-vis="${m.id}" title="${hidden ? 'Tampilkan area' : 'Sembunyikan sementara'}" aria-label="Toggle visibilitas">
              ${hidden ? eyeOffSvg : eyeOnSvg}
            </button>
            <button type="button" class="m-ai-layer-del" data-mask-del="${m.id}" title="Hapus ${m.name}" aria-label="Hapus ${m.name}">
              ${trashSvg}
            </button>
          </div>
        `;
        row.addEventListener('click', () => selectMask(m.id));
        row.querySelector('[data-mask-vis]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleMaskVisibility(m.id);
        });
        row.querySelector('[data-mask-del]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          removeMask(m.id);
        });
        stack.appendChild(row);
      });
      listBox.appendChild(stack);
    }
  }

  if (!editorBody) return;
  if (!activeMask || showPicker) {
    editorBody.classList.add('d-none');
    editorBody.classList.remove('d-flex');
    return;
  }

  editorBody.classList.remove('d-none');
  editorBody.classList.add('d-flex');

  const invertChk = $('maskInvertToggle');
  if (invertChk) invertChk.checked = Boolean(activeMask.invert);

  const toggleBox = (id, on) => {
    const el = $(id);
    if (!el) return;
    el.classList.toggle('d-none', !on);
    el.classList.toggle('d-flex', on);
  };
  const isAuto = activeMask.type === 'subject' || activeMask.type === 'sky' || activeMask.type === 'background';
  const canRefine = activeMask.type !== 'brush' && !((activeMask.type === 'linear' || activeMask.type === 'radial') && activeMask.placed === false);
  toggleBox('maskRefineBox', canRefine);
  if (canRefine) {
    const refiningNow = state.refineMode === 'add' || state.refineMode === 'erase';
    document.querySelectorAll('[data-refine-mode]').forEach((b) => {
      const mMode = b.dataset.refineMode;
      const isAct = state.refineMode === mMode;
      b.classList.toggle('is-active', isAct);
      b.classList.toggle('is-erase', mMode === 'erase');
    });
    const hasRefineStrokes = Array.isArray(activeMask.refineStrokes) && activeMask.refineStrokes.length > 0;
    $('btnClearRefineStrokes')?.classList.toggle('d-none', !hasRefineStrokes);
    toggleBox('maskRefineSliders', refiningNow);
    if (refiningNow) {
      const hEl = $('maskRefineHint');
      if (hEl) {
        hEl.textContent = state.refineMode === 'erase'
          ? 'Usap area di foto untuk mengurangi / menghapus bagian masking yang berlebih.'
          : 'Usap area di foto untuk menambahkan bagian subjek yang belum masuk.';
      }
      const rSz = $('maskRefineSize');
      const rSzVal = $('maskRefineSizeVal');
      if (rSz) { rSz.value = state.refineSize; setRangeFill(rSz); }
      if (rSzVal) rSzVal.textContent = `${state.refineSize}%`;
      const rFt = $('maskRefineFeather');
      const rFtVal = $('maskRefineFeatherVal');
      if (rFt) { rFt.value = state.refineFeather; setRangeFill(rFt); }
      if (rFtVal) rFtVal.textContent = `${state.refineFeather}%`;
    }
  }
  toggleBox('maskAutoControls', isAuto);
  toggleBox('maskLandscapeControls', activeMask.type === 'landscape');
  toggleBox('maskObjectControls', activeMask.type === 'object');
  toggleBox('maskBrushControls', activeMask.type === 'brush');
  toggleBox('maskRadialControls', activeMask.type === 'radial');
  toggleBox('maskLinearControls', activeMask.type === 'linear');
  toggleBox('maskColorRangeControls', activeMask.type === 'color_range');
  toggleBox('maskLumRangeControls', activeMask.type === 'luminance_range');
  toggleBox('maskDepthRangeControls', activeMask.type === 'depth_range');
  toggleBox('maskPeopleControls', activeMask.type === 'people');

  const syncSliderVal = (id, valId, value, suffix = '%') => {
    const inp = $(id);
    const lbl = $(valId);
    if (inp) { inp.value = value; setRangeFill(inp); }
    if (lbl) lbl.textContent = `${value}${suffix}`;
  };

  if (isAuto) {
    const hints = {
      subject: 'Subjek utama dideteksi otomatis. Geser sensitivitas untuk memperluas atau mempersempit seleksi.',
      sky: 'Area langit di bagian atas dideteksi otomatis tanpa bocor ke objek di bawahnya.',
      background: 'Latar belakang di sekeliling subjek dideteksi otomatis. Cocok untuk blur latar atau gelapkan background.',
    };
    const hEl = $('maskAutoHint');
    if (hEl) hEl.textContent = hints[activeMask.type] || hints.subject;
    syncSliderVal('maskAutoSens', 'maskAutoSensVal', activeMask.sensitivity ?? 55);
    syncSliderVal('maskAutoFeather', 'maskAutoFeatherVal', activeMask.feather ?? 45);
  } else if (activeMask.type === 'landscape') {
    const tgt = activeMask.target || 'all';
    document.querySelectorAll('[data-landscape-target]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.landscapeTarget === tgt);
    });
    syncSliderVal('maskLandSens', 'maskLandSensVal', activeMask.sensitivity ?? 55);
    syncSliderVal('maskLandFeather', 'maskLandFeatherVal', activeMask.feather ?? 45);
  } else if (activeMask.type === 'object') {
    syncSliderVal('maskObjTol', 'maskObjTolVal', activeMask.tolerance ?? 42);
    syncSliderVal('maskObjRad', 'maskObjRadVal', activeMask.radius ?? 55);
    syncSliderVal('maskObjFeather', 'maskObjFeatherVal', activeMask.feather ?? 35);
  } else if (activeMask.type === 'brush') {
    document.querySelectorAll('[data-brush-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.brushMode === state.brushMode);
    });
    syncSliderVal('maskBrushSize', 'maskBrushSizeVal', state.brushSize);
    syncSliderVal('maskBrushFeather', 'maskBrushFeatherVal', state.brushFeather);
  } else if (activeMask.type === 'radial') {
    const placed = activeMask.placed !== false;
    const pr = $('maskRadialPrompt');
    const redraw = $('btnRedrawRadial');
    if (pr) {
      pr.textContent = placed
        ? 'Geser titik tengah untuk memindahkan, atau seret tombol putar di tepi elips.'
        : 'Klik dan seret langsung di atas foto untuk membentuk Gradien Radial.';
    }
    redraw?.classList.toggle('d-none', !placed);
    toggleBox('maskRadialSliders', placed);
    if (placed) {
      syncSliderVal('maskRadialRx', 'maskRadialRxVal', activeMask.rx ?? activeMask.radius ?? 30);
      syncSliderVal('maskRadialRy', 'maskRadialRyVal', activeMask.ry ?? activeMask.radius ?? 22);
      syncSliderVal('maskRadialAngle', 'maskRadialAngleVal', activeMask.angle ?? 0, '°');
      syncSliderVal('maskRadialFeather', 'maskRadialFeatherVal', activeMask.feather ?? 55);
    }
  } else if (activeMask.type === 'linear') {
    const placed = activeMask.placed !== false;
    const pr = $('maskLinearPrompt');
    const redraw = $('btnRedrawLinear');
    if (pr) {
      pr.textContent = placed
        ? 'Geser titik tengah untuk memindahkan, atau seret titik putar untuk merotasi 360°.'
        : 'Klik dan seret langsung di atas foto untuk menarik arah Gradien Linier.';
    }
    redraw?.classList.toggle('d-none', !placed);
    toggleBox('maskLinearSliders', placed);
    if (placed) {
      const ang = ((Math.round(activeMask.angle ?? 90) % 360) + 360) % 360;
      document.querySelectorAll('[data-linear-angle]').forEach((b) => {
        b.classList.toggle('is-active', Math.abs(Number(b.dataset.linearAngle) - ang) <= 8);
      });
      syncSliderVal('maskLinearAngle', 'maskLinearAngleVal', ang, '°');
      syncSliderVal('maskLinearSpan', 'maskLinearSpanVal', activeMask.span ?? 28);
    }
  } else if (activeMask.type === 'color_range') {
    const hex = rgbToHex(activeMask.color);
    const sw = $('maskColorSwatch');
    const hexEl = $('maskColorHex');
    if (sw) sw.style.background = hex;
    if (hexEl) hexEl.textContent = hex;
    syncSliderVal('maskColorTol', 'maskColorTolVal', activeMask.tolerance ?? 38);
    syncSliderVal('maskColorFeather', 'maskColorFeatherVal', activeMask.feather ?? 40);
  } else if (activeMask.type === 'luminance_range') {
    const lo = Math.min(activeMask.minLum ?? 55, activeMask.maxLum ?? 100);
    const hi = Math.max(activeMask.minLum ?? 55, activeMask.maxLum ?? 100);
    const win = $('maskLumBarWindow');
    if (win) { win.style.left = `${lo}%`; win.style.width = `${Math.max(2, hi - lo)}%`; }
    syncSliderVal('maskLumMin', 'maskLumMinVal', activeMask.minLum ?? 55);
    syncSliderVal('maskLumMax', 'maskLumMaxVal', activeMask.maxLum ?? 100);
    syncSliderVal('maskLumFeather', 'maskLumFeatherVal', activeMask.feather ?? 35);
  } else if (activeMask.type === 'depth_range') {
    const lo = Math.min(activeMask.minDepth ?? 0, activeMask.maxDepth ?? 48);
    const hi = Math.max(activeMask.minDepth ?? 0, activeMask.maxDepth ?? 48);
    const win = $('maskDepthBarWindow');
    if (win) { win.style.left = `${lo}%`; win.style.width = `${Math.max(2, hi - lo)}%`; }
    syncSliderVal('maskDepthMin', 'maskDepthMinVal', activeMask.minDepth ?? 0);
    syncSliderVal('maskDepthMax', 'maskDepthMaxVal', activeMask.maxDepth ?? 48);
    syncSliderVal('maskDepthFeather', 'maskDepthFeatherVal', activeMask.feather ?? 45);
  } else if (activeMask.type === 'people') {
    const part = activeMask.part || 'all';
    document.querySelectorAll('[data-people-part]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.peoplePart === part);
    });
    syncSliderVal('maskPeopleSens', 'maskPeopleSensVal', activeMask.sensitivity ?? 55);
    syncSliderVal('maskPeopleFeather', 'maskPeopleFeatherVal', activeMask.feather ?? 40);
  }

  const wrap = $('maskSlidersWrap');
  if (!wrap) return;
  wrap.innerHTML = '';
  MASK_SLIDERS.forEach((s) => {
    const val = Number(activeMask.adjustments?.[s.key] || 0);
    const box = document.createElement('div');
    box.className = 'm-slider-item py-2 px-2';
    box.style.background = 'var(--color-bg-subtle)';
    box.innerHTML = `
      <div class="m-slider-head mb-1">
        <span>${s.label}</span>
        <div class="d-flex align-items-center gap-1">
          <span class="m-slider-val">${s.min < 0 ? fmtSigned(val) : val}</span>
          <button type="button" class="m-ai-layer-del ${val === 0 ? 'd-none' : ''}" style="width:22px;height:22px" data-reset-mask-slider="${s.key}" title="Reset ${s.label}" aria-label="Reset ${s.label}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
      </div>
      <input type="range" class="m-slider-range" min="${s.min}" max="${s.max}" value="${val}" aria-label="${s.label} masking">
    `;
    const inp = box.querySelector('input');
    const valSpan = box.querySelector('.m-slider-val');
    const resetItemBtn = box.querySelector('[data-reset-mask-slider]');
    setRangeFill(inp);

    resetItemBtn?.addEventListener('click', () => {
      activeMask.adjustments[s.key] = 0;
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
    });

    inp.addEventListener('pointerdown', () => {
      if (state.showMaskOverlay) {
        state.showMaskOverlay = false;
        renderCanvas(false);
      }
    });
    inp.addEventListener('input', () => {
      state.showMaskOverlay = false;
      const v = Number(inp.value);
      activeMask.adjustments[s.key] = v;
      if (valSpan) valSpan.textContent = s.min < 0 ? fmtSigned(v) : `${v}`;
      resetItemBtn?.classList.toggle('d-none', v === 0);
      setRangeFill(inp);
      scheduleRender(true);
      markDirty();
    });
    inp.addEventListener('change', () => {
      pushHistory();
      syncMaskPanel();
    });

    wrap.appendChild(box);
  });
}

function syncAiEffectStrengthDisplays(type, strength) {
  document.querySelectorAll(`[data-ai-eff-slider="${type}"]`).forEach((inp) => {
    if (document.activeElement !== inp) inp.value = strength;
    setRangeFill(inp);
  });
  document.querySelectorAll(`[data-ai-eff-val="${type}"]`).forEach((lbl) => {
    lbl.textContent = `${strength}%`;
  });
}

function syncAiEffectsPanel() {
  const containers = document.querySelectorAll('[data-ai-layers-box]');
  if (!containers.length) return;

  if (!state.effects.length) {
    containers.forEach((box) => {
      box.classList.add('d-none');
      box.innerHTML = '';
    });
    return;
  }

  const trashSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

  containers.forEach((box) => {
    box.classList.remove('d-none');
    box.innerHTML = '';

    const hdr = document.createElement('div');
    hdr.className = 'm-ai-layers-header';
    hdr.innerHTML = `
      <div class="d-flex align-items-center gap-2">
        <span class="fw-bold" style="font-size:13.5px">Efek dari Tanya AI</span>
        <span class="m-mode-badge">${state.effects.length} aktif</span>
      </div>
      ${state.effects.length >= 2 ? '<button type="button" class="btn btn-link p-0 text-decoration-none small fw-semibold" style="font-size:12px; color:var(--color-status-error)" data-clear-all-effects>Hapus semua</button>' : ''}
    `;
    hdr.querySelector('[data-clear-all-effects]')?.addEventListener('click', clearAllEffects);
    box.appendChild(hdr);

    state.effects.forEach((eff) => {
      const card = document.createElement('div');
      card.className = 'm-ai-layer-card';
      card.innerHTML = `
        <div class="m-ai-layer-head">
          <span class="m-ai-layer-name">
            <span class="m-ai-layer-dot"></span>
            <span class="text-truncate">${eff.label}</span>
          </span>
          <div class="d-flex align-items-center gap-1">
            <span class="m-slider-val" style="font-size:13px" data-ai-eff-val="${eff.type}">${eff.strength}%</span>
            <button type="button" class="m-ai-layer-del" data-del-eff="${eff.type}" title="Hapus efek ${eff.label}" aria-label="Hapus efek ${eff.label}">
              ${trashSvg}
            </button>
          </div>
        </div>
        <input type="range" class="m-slider-range" min="0" max="100" value="${eff.strength}" data-ai-eff-slider="${eff.type}" aria-label="Kekuatan ${eff.label}">
      `;

      const range = card.querySelector('input');
      setRangeFill(range);
      range.addEventListener('input', () => {
        const v = Number(range.value);
        eff.strength = v;
        syncAiEffectStrengthDisplays(eff.type, v);
        scheduleRender(true);
        markDirty();
      });
      range.addEventListener('change', () => pushHistory());

      card.querySelector('[data-del-eff]')?.addEventListener('click', () => removeEffect(eff.type));

      if (eff.type === 'sunlight') {
        const posWrap = document.createElement('div');
        posWrap.className = 'm-ai-pos-pills';
        const presets = [
          { label: 'Kiri atas', x: 0.16, y: 0.14 },
          { label: 'Tengah', x: 0.50, y: 0.14 },
          { label: 'Kanan atas', x: 0.84, y: 0.14 },
        ];
        presets.forEach((pt) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'm-ai-pos-btn';
          if (Math.abs((eff.x ?? 0.16) - pt.x) < 0.12 && (eff.y ?? 0.14) < 0.35) {
            b.classList.add('is-active');
          }
          b.textContent = pt.label;
          b.addEventListener('click', () => {
            eff.x = pt.x;
            eff.y = pt.y;
            pushHistory();
            syncAiEffectsPanel();
            renderCanvas(true);
            markDirty();
          });
          posWrap.appendChild(b);
        });
        card.appendChild(posWrap);
      }

      box.appendChild(card);
    });
  });
}

function syncNaturalToggles() {
  document.querySelectorAll('[data-natural-toggle]').forEach((btn) => {
    btn.classList.toggle('is-on', state.naturalGuard);
    btn.setAttribute('aria-pressed', state.naturalGuard ? 'true' : 'false');
    const lbl = btn.querySelector('[data-natural-label]');
    if (lbl) lbl.textContent = state.naturalGuard ? 'Batas Natural · Aktif' : 'Rentang Penuh · 100';
  });
}

function syncGeoToolbar() {
  document.querySelectorAll('[data-ratio]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.ratio === (state.geo.ratio || 'free'));
  });
  const stage = $('photoStage');
  const zLbl = $('zoomLabel');
  if (stage) stage.classList.toggle('is-zoomed', state.zoomed);
  if (zLbl) zLbl.textContent = state.zoomed ? '145%' : '100%';
}

function setEditorHasPhoto(hasPhoto) {
  $('editor')?.classList.toggle('is-empty', !hasPhoto);
  const expBtn = $('btnOpenExport');
  if (expBtn) expBtn.disabled = !hasPhoto;
  const reAuto = $('btnReAuto');
  if (reAuto) reAuto.disabled = !hasPhoto;
  const resetAll = $('btnResetAll');
  if (resetAll) resetAll.disabled = !hasPhoto;
  const savePreset = $('btnOpenSavePreset');
  if (savePreset) savePreset.disabled = !hasPhoto;
  document.querySelectorAll('[data-save-draft]').forEach((b) => { b.disabled = !hasPhoto; });
  const uploadLbl = $('btnTopUploadLabel');
  if (uploadLbl) uploadLbl.textContent = hasPhoto ? 'Ganti' : 'Unggah';

  if (!hasPhoto) {
    const fnEl = $('fileNameDisplay');
    if (fnEl) fnEl.textContent = 'Belum ada foto';
    setStatusText('Unggah foto untuk mulai mengedit');
    const recWrap = $('recommendedMoods');
    if (recWrap) {
      recWrap.innerHTML = '<div class="small p-3 rounded-3" style="grid-column:1/-1;background:var(--color-bg-subtle);color:var(--color-text-secondary)">Unggah fotomu dulu untuk melihat rekomendasi &amp; pratinjau mood secara langsung.</div>';
    }
  }
}

function requirePhotoOrPrompt() {
  if (state.img) return true;
  toast('info', 'Unggah fotomu dulu untuk mulai mengedit.');
  openModal('modalUpload');
  return false;
}

function syncAutoPanel() {
  const eff = activeEffectiveParams();
  const activeEntries = KEYS
    .map((k) => ({ key: k, val: eff[k] || 0, name: sliderDefs[k]?.name || k }))
    .filter((x) => x.val !== 0);

  const titleEl = $('autoStatusTitle');
  if (titleEl && !state.img) {
    titleEl.textContent = 'Menunggu foto';
  }

  const diag = $('autoDiagnosis');
  if (diag) {
    if (!state.img) {
      diag.textContent = 'Unggah fotomu dulu untuk mulai analisis otomatis.';
    } else {
      diag.textContent = state.lastAutoDiagnosis
        || (activeEntries.length > 0
          ? 'Penyesuaian aktif diterapkan. Geser slider di bawah atau buka tab Manual untuk detail penuh.'
          : 'Foto masih dalam kondisi asli. Klik Analisis ulang untuk merapikan pencahayaan secara otomatis.');
    }
  }

  const countEl = $('autoChangeCount');
  if (countEl) countEl.textContent = `${activeEntries.length} perubahan`;

  const tagsEl = $('autoChangeTags');
  if (tagsEl) {
    tagsEl.innerHTML = '';
    if (activeEntries.length === 0) {
      tagsEl.innerHTML = '<span class="small" style="color:var(--color-text-muted)">Belum ada perubahan slider.</span>';
    } else {
      activeEntries.forEach((item) => {
        const tag = document.createElement('span');
        tag.className = 'm-change-tag';
        tag.innerHTML = `<span class="m-change-tag-name">${item.name}</span><span class="m-change-tag-val">${fmtSigned(item.val)}</span>`;
        tagsEl.appendChild(tag);
      });
    }
  }

  const syncedWrap = $('syncedSliders');
  if (syncedWrap) {
    const top3Keys = activeEntries
      .slice()
      .sort((a, b) => Math.abs(b.val) - Math.abs(a.val))
      .slice(0, 3)
      .map((x) => x.key);
    const displayKeys = top3Keys.length > 0 ? top3Keys : ['terang', 'ketegasan', 'hangat_dingin'];

    syncedWrap.innerHTML = '';
    displayKeys.forEach((k) => {
      const def = sliderDefs[k];
      if (!def) return;
      const val = eff[k] || 0;
      const box = document.createElement('div');
      box.className = 'm-slider-item py-2 px-2';
      box.style.background = 'var(--color-bg-subtle)';
      box.innerHTML = `
        <div class="m-slider-head mb-1">
          <span>${def.name}</span>
          <div class="d-flex align-items-center gap-1">
            <span class="m-slider-val">${fmtSigned(val)}</span>
            ${val !== 0 ? `<button type="button" class="m-ai-layer-del" style="width:22px;height:22px" data-reset-synced="${k}" title="Reset ${def.name} ke 0" aria-label="Reset ${def.name}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>` : ''}
          </div>
        </div>
        <input type="range" class="m-slider-range" min="${def.min}" max="${def.max}" value="${val}">
      `;
      const input = box.querySelector('input');
      const valSpan = box.querySelector('.m-slider-val');
      setRangeFill(input);
      box.querySelector('[data-reset-synced]')?.addEventListener('click', () => {
        state.params[k] = 0;
        pushHistory();
        syncAllUI();
        renderCanvas(true);
        markDirty();
      });
      input.addEventListener('input', () => {
        if (!requirePhotoOrPrompt()) {
          input.value = 0;
          setRangeFill(input);
          return;
        }
        state.params[k] = Number(input.value);
        valSpan.textContent = fmtSigned(activeEffectiveParams()[k]);
        setRangeFill(input);
        syncManualSlider(k);
        updateAutoTagsOnly();
        scheduleRender(true);
        markDirty();
      });
      input.addEventListener('change', () => pushHistory());
      syncedWrap.appendChild(box);
    });
  }
}

function updateAutoTagsOnly() {
  const eff = activeEffectiveParams();
  const activeEntries = KEYS
    .map((k) => ({ key: k, val: eff[k] || 0, name: sliderDefs[k]?.name || k }))
    .filter((x) => x.val !== 0);
  const countEl = $('autoChangeCount');
  if (countEl) countEl.textContent = `${activeEntries.length} perubahan`;
  const tagsEl = $('autoChangeTags');
  if (!tagsEl) return;
  tagsEl.innerHTML = activeEntries.length === 0
    ? '<span class="small" style="color:var(--color-text-muted)">Belum ada perubahan slider.</span>'
    : activeEntries.map((i) => `<span class="m-change-tag"><span class="m-change-tag-name">${i.name}</span><span class="m-change-tag-val">${fmtSigned(i.val)}</span></span>`).join('');
}

function syncMoodPanel() {
  const mood = moodsList.find((m) => Number(m.id) === Number(state.moodId)) || moodsList[0];

  document.querySelectorAll('#recommendedMoods [data-mood-id], #otherMoods [data-mood-id]').forEach((el) => {
    el.classList.toggle('is-selected', Number(el.dataset.moodId) === Number(state.moodId));
  });

  const nameEl = $('moodIntensityName');
  const titleEl = $('moodRecipeTitle');
  const descEl = $('moodRecipeDesc');
  const valEl = $('moodIntensityVal');
  const rangeEl = $('moodIntensity');

  if (mood) {
    if (nameEl) nameEl.textContent = mood.name;
    if (titleEl) titleEl.textContent = mood.name;
    if (descEl) descEl.textContent = mood.description || '';
  }
  if (valEl) valEl.textContent = `${state.intensity}%`;
  if (rangeEl) {
    rangeEl.value = state.intensity;
    setRangeFill(rangeEl);
  }

  const tagsEl = $('moodRecipeTags');
  if (tagsEl) {
    const eff = activeEffectiveParams();
    const list = KEYS.filter((k) => eff[k] !== 0);
    tagsEl.innerHTML = list.length === 0
      ? '<span class="small" style="color:var(--color-text-muted)">Geser intensitas untuk melihat resep.</span>'
      : list.map((k) => `<span class="m-change-tag"><span class="m-change-tag-name">${sliderDefs[k]?.name || k}</span><span class="m-change-tag-val">${fmtSigned(eff[k])}</span></span>`).join('');
  }
}

function syncManualSlider(k) {
  const eff = activeEffectiveParams();
  const val = eff[k] || 0;
  const input = document.querySelector(`[data-slider="${k}"]`);
  const valEl = $(`val-${k}`);
  const item = document.querySelector(`[data-slider-item="${k}"]`);
  if (input) {
    input.value = val;
    setRangeFill(input);
  }
  if (valEl) valEl.textContent = fmtSigned(val);
  if (item && document.activeElement !== input) {
    item.classList.toggle('is-active', false);
  }
}

function syncManualPanel() {
  const eff = activeEffectiveParams();
  let count = 0;
  for (const k of KEYS) {
    if (eff[k] !== 0) count++;
    syncManualSlider(k);
  }
  const badge = $('manualActiveCount');
  if (badge) badge.textContent = `${count} aktif`;
}

/* ================================================================== */
/* Loading Images & Samples                                           */
/* ================================================================== */
function loadImageFromSource(src, { originalName, file = null, keepPhotoId = false, afterLoad = null } = {}) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    state.img = img;
    state.file = file;
    state.originalName = originalName || 'foto-moodly.jpg';
    if (!keepPhotoId) state.photoId = null;

    const fnEl = $('fileNameDisplay');
    if (fnEl) fnEl.textContent = state.originalName;
    setEditorHasPhoto(true);

    rebuildBase();
    buildMoodPreviews();

    if (typeof afterLoad === 'function') {
      afterLoad();
    } else {
      syncAllUI();
      renderCanvas(true);
    }
  };
  img.onerror = () => {
    toast('error', 'Gagal memuat gambar. Coba pilih file lain.');
  };
  img.src = src;
}

function handlePickedFile(file) {
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    toast('error', 'Format foto harus JPG, PNG, atau WebP.');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    toast('error', 'Ukuran foto melebihi batas 5 MB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    state.geo = { rotate: 0, ratio: 'free' };
    state.effects = defaultEffects();
    state.masks = [];
    state.activeMaskId = null;
    state.maskSeq = 0;
    state.params = emptyParams();
    state.history = [];
    state.future = [];
    loadImageFromSource(ev.target.result, {
      originalName: file.name,
      file,
      afterLoad: () => {
        pushHistory();
        syncEditorUrl(null);
        // Cadangkan cepat ke browser dan jadwalkan auto-save pertama agar tahan refresh
        saveLocalRecovery();
        markDirty({ delay: 450 });

        const pending = state.pendingInitial;
        state.pendingInitial = null;
        $('uploadContextBanner')?.classList.add('d-none');
        $('uploadContextBanner')?.classList.remove('d-flex');

        if (pending?.preset) {
          const pr = presetsList.find((p) => Number(p.id) === Number(pending.preset));
          if (pr) {
            closeModals();
            state.params = { ...emptyParams(), ...(pr.adjustments || {}) };
            pushHistory();
            setMode('manual');
            syncAllUI();
            renderCanvas(true);
            markDirty({ delay: 450 });
            toast('success', `Preset "${pr.name}" diterapkan ke fotomu!`);
            return;
          }
        }

        if (pending?.mood) {
          const needle = String(pending.mood).toLowerCase();
          const matched = moodsList.find((m) => m.slug.toLowerCase() === needle || m.name.toLowerCase() === needle);
          if (matched) {
            closeModals();
            setMode('mood');
            applyMood(matched.id, 100, { recordHistory: true });
            return;
          }
        }

        if (pending?.mode) {
          closeModals();
          setMode(pending.mode, { applyDefaults: pending.mode !== 'manual', animateAuto: pending.mode === 'otomatis' });
          return;
        }

        const nameEl = $('modePickFileName');
        if (nameEl) nameEl.textContent = file.name;
        openModal('modalModePick');
      },
    });
  };
  reader.readAsDataURL(file);
}

/* ================================================================== */
/* Asisten AI Chat & Interactive Effect Card                          */
/* ================================================================== */
function appendAiBubble(role, text, { cardType = null } = {}) {
  const list = $('aiMessages');
  if (!list) return;

  const row = document.createElement('div');
  row.className = `m-ai-msg ${role === 'user' ? 'is-user' : ''}`;

  if (role === 'assistant') {
    const av = document.createElement('span');
    av.className = 'm-ai-avatar';
    av.style.width = '26px';
    av.style.height = '26px';
    av.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>';
    row.appendChild(av);
  }

  const bubble = document.createElement('div');
  bubble.className = 'm-ai-bubble';
  const p = document.createElement('div');
  p.textContent = text;
  bubble.appendChild(p);

  if (cardType && AI_EFFECT_META[cardType]) {
    const eff = findEffect(cardType);
    const meta = AI_EFFECT_META[cardType];
    const initVal = eff ? eff.strength : meta.defaultStrength;
    const card = document.createElement('div');
    card.className = 'm-ai-effect-card';
    card.innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-2" style="font-size:12.5px; font-weight:700">
        <span>Kekuatan ${meta.label}</span>
        <span style="color:var(--color-text-brand)" data-ai-eff-val="${cardType}">${initVal}%</span>
      </div>
      <input type="range" class="m-slider-range mb-2" min="0" max="100" value="${initVal}" data-ai-eff-slider="${cardType}">
      <div class="d-flex justify-content-end gap-2 mt-2">
        <button type="button" class="m-btn m-btn-ghost m-btn-sm py-1 px-2" data-eff-cancel>Hapus</button>
        <button type="button" class="m-btn m-btn-primary m-btn-sm py-1 px-3" data-eff-apply>Selesai</button>
      </div>
    `;
    const rng = card.querySelector('input');
    setRangeFill(rng);

    rng.addEventListener('input', () => {
      const v = Number(rng.value);
      const target = findEffect(cardType) || upsertEffect({ type: cardType, strength: v });
      if (target) target.strength = v;
      syncAiEffectStrengthDisplays(cardType, v);
      scheduleRender(true);
      markDirty();
    });
    rng.addEventListener('change', () => pushHistory());

    card.querySelector('[data-eff-cancel]').addEventListener('click', () => {
      removeEffect(cardType);
      card.remove();
    });

    card.querySelector('[data-eff-apply]').addEventListener('click', () => {
      pushHistory();
      toast('success', `Efek ${meta.label} tersimpan di daftar Efek AI.`);
      $('aiPopover')?.classList.remove('is-open');
    });

    bubble.appendChild(card);
  }

  row.appendChild(bubble);
  list.appendChild(row);
  list.scrollTop = list.scrollHeight;
}

function submitAiPrompt(rawText) {
  const text = (rawText || '').trim();
  if (!text) return;

  appendAiBubble('user', text);
  const res = interpretAiCommand(text, state.params, state.effects, moodsList);

  if (res.resetAll) {
    state.params = emptyParams();
    state.effects = defaultEffects();
    state.masks = [];
    state.activeMaskId = null;
  } else {
    if (res.matchedMood) {
      state.moodId = res.matchedMood.id;
      state.intensity = 100;
      state.params = { ...emptyParams(), ...res.sliderDelta };
    } else if (res.sliderDelta) {
      Object.entries(res.sliderDelta).forEach(([k, v]) => {
        if (KEYS.includes(k)) state.params[k] = v;
      });
    }
    if (Array.isArray(res.removeTypes) && res.removeTypes.length) {
      state.effects = state.effects.filter((e) => !res.removeTypes.includes(e.type));
    }
    if (Array.isArray(res.upsertEffects) && res.upsertEffects.length) {
      res.upsertEffects.forEach((patch) => upsertEffect(patch));
    }
  }

  pushHistory();
  syncAllUI();
  renderCanvas(true);
  markDirty();
  appendAiBubble('assistant', res.reply, { cardType: res.cardEffectType || null });
}

/* ================================================================== */
/* Save Draft & Save Preset                                           */
/* ================================================================== */
function storePendingGuestDraft() {
  try {
    const modeLabel = state.mode === 'otomatis'
      ? 'Otomatis'
      : state.mode === 'mood'
        ? 'Mood'
        : state.mode === 'masking'
          ? 'Masking'
          : 'Manual';
    sessionStorage.setItem('moodly_pending_draft', JSON.stringify({
      filename: state.originalName,
      modeLabel,
      savedAt: Date.now(),
    }));
  } catch {
    // ignore storage errors
  }
}

async function ensureUploadableOriginalBlob() {
  if (state.file) return state.file;
  const orig = geometryCanvas(state.img, { rotate: 0, ratio: 'free' }, 1800);
  return new Promise((resolve) => orig.toBlob((b) => resolve(b), 'image/jpeg', 0.92));
}

async function saveDraft({ silent = false, isAutoSave = false } = {}) {
  if (!cfg.auth) {
    storePendingGuestDraft();
    saveLocalRecovery();
    if (!silent) openModal('modalGuestSave');
    return { ok: false, reason: 'guest' };
  }
  if (!state.img) return { ok: false, reason: 'no_image' };

  if (state.autoSaveTimer) {
    clearTimeout(state.autoSaveTimer);
    state.autoSaveTimer = null;
  }

  if (state.savingDraft) {
    state.pendingResave = true;
    return { ok: true, queued: true, photo_id: state.photoId };
  }

  state.savingDraft = true;
  state.pendingResave = false;

  const btns = document.querySelectorAll('[data-save-draft]');
  if (!isAutoSave) btns.forEach((b) => { b.disabled = true; });
  setStatusText(isAutoSave ? 'Menyimpan otomatis ke Draft...' : 'Menyimpan ke Draft...');

  try {
    const fd = new FormData();
    const safeMode = dbSafeMode();
    if (state.photoId) fd.append('photo_id', String(state.photoId));
    fd.append('original_name', state.originalName);
    fd.append('mode', safeMode);
    if (safeMode === 'mood' && state.moodId) {
      fd.append('mood_id', String(state.moodId));
      fd.append('mood_intensity', String(state.intensity));
    }
    fd.append('adjustments', JSON.stringify(activeEffectiveParams()));
    fd.append('ai_analysis', JSON.stringify(buildAiAnalysisPayload()));
    if (state.geo.ratio && state.geo.ratio !== 'free') {
      fd.append('crop_ratio', state.geo.ratio);
    }
    fd.append('rotation', String(state.geo.rotate || 0));
    fd.append('width', String(state.img.naturalWidth || canvas.width));
    fd.append('height', String(state.img.naturalHeight || canvas.height));

    if (!state.photoId) {
      const origBlob = await ensureUploadableOriginalBlob();
      const uploadName = state.file?.name
        || (/\.(jpe?g|png|webp)$/i.test(state.originalName) ? state.originalName : `${state.originalName}.jpg`);
      fd.append('original', origBlob, uploadName);
    }

    const thumbBlob = await withCleanCanvas(() => new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)));
    if (thumbBlob) fd.append('thumbnail', thumbBlob, 'preview.jpg');

    const res = await fetch(cfg.routes.save, {
      method: 'POST',
      headers: { 'X-CSRF-TOKEN': cfg.csrf, Accept: 'application/json' },
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Gagal menyimpan draft.');

    state.photoId = data.photo_id;
    state.dirty = false;
    syncEditorUrl(state.photoId);
    $('btnDeleteCurrentDraft')?.classList.remove('d-none');
    clearLocalRecovery();
    setStatusText(`Tersimpan otomatis · ${fmtTimeNow()}`);
    if (!silent) toast('success', data.message || 'Tersimpan ke Draft Foto Saya.');
    return { ok: true, photo_id: data.photo_id };
  } catch (err) {
    setStatusText('Gagal auto-save · klik Simpan ke Draft');
    if (!silent) toast('error', err.message || 'Terjadi kesalahan saat menyimpan draft.');
    return { ok: false, error: err.message || 'Terjadi kesalahan saat menyimpan draft.' };
  } finally {
    state.savingDraft = false;
    btns.forEach((b) => { b.disabled = !state.img; });
    if (state.pendingResave && state.img) {
      state.pendingResave = false;
      scheduleAutoSave(500);
    }
  }
}

function openSavePresetModal() {
  if (!cfg.auth) {
    storePendingGuestDraft();
    openModal('modalGuestSave');
    return;
  }
  const eff = activeEffectiveParams();
  const active = KEYS.filter((k) => eff[k] !== 0);
  if (active.length === 0) {
    toast('info', 'Atur minimal satu slider dulu sebelum menyimpan preset.');
    return;
  }

  const preview = $('presetRecipePreview');
  if (preview) {
    preview.innerHTML = active
      .map((k) => `<span class="m-change-tag"><span class="m-change-tag-name">${sliderDefs[k]?.name || k}</span><span class="m-change-tag-val">${fmtSigned(eff[k])}</span></span>`)
      .join('');
  }
  const inp = $('presetNameInput');
  const err = $('presetNameError');
  if (inp) { inp.value = ''; inp.classList.remove('is-invalid'); }
  if (err) err.classList.add('d-none');
  openModal('modalSavePreset');
  setTimeout(() => inp?.focus(), 60);
}

async function confirmSavePreset() {
  const inp = $('presetNameInput');
  const err = $('presetNameError');
  const errText = $('presetNameErrorText');
  const name = (inp?.value || '').trim();
  if (!name) {
    inp?.classList.add('is-invalid');
    if (errText) errText.textContent = 'Masukkan nama preset terlebih dahulu.';
    err?.classList.remove('d-none');
    inp?.focus();
    return;
  }

  const btn = $('btnConfirmSavePreset');
  if (btn) btn.disabled = true;

  try {
    const res = await fetch(cfg.routes.presetStore, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': cfg.csrf,
        Accept: 'application/json',
      },
      body: JSON.stringify({
        name,
        adjustments: activeEffectiveParams(),
        base_mood_id: state.mode === 'mood' ? state.moodId : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.errors?.name?.[0] || data.message || 'Gagal menyimpan preset.';
      inp?.classList.add('is-invalid');
      if (errText) errText.textContent = msg;
      err?.classList.remove('d-none');
      return;
    }

    presetsList.unshift(data);
    renderEditorPresets();
    closeModals();
    toast('success', `Preset "${data.name}" berhasil disimpan!`);
  } catch (e) {
    toast('error', e.message || 'Gagal menyimpan preset.');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderEditorPresets() {
  const box = $('presetBox');
  const wrap = $('presetChips');
  if (!box || !wrap) return;

  if (!presetsList.length) {
    box.classList.add('d-none');
    wrap.innerHTML = '';
    return;
  }

  box.classList.remove('d-none');
  wrap.innerHTML = '';
  presetsList.forEach((pr) => {
    const pill = document.createElement('div');
    pill.className = 'm-preset-chip-wrap';
    pill.innerHTML = `
      <button type="button" class="m-preset-chip-apply" data-apply-preset="${pr.id}">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
        <span></span>
      </button>
      <button type="button" class="m-preset-chip-del" data-delete-preset="${pr.id}" title="Hapus preset ${pr.name}" aria-label="Hapus preset ${pr.name}">&times;</button>
    `;
    pill.querySelector('.m-preset-chip-apply span').textContent = pr.name;

    pill.querySelector('[data-apply-preset]').addEventListener('click', () => {
      if (!requirePhotoOrPrompt()) return;
      state.params = { ...emptyParams(), ...(pr.adjustments || {}) };
      pushHistory();
      syncAllUI();
      renderCanvas(true);
      markDirty();
      toast('success', `Preset "${pr.name}" diterapkan.`);
    });

    pill.querySelector('[data-delete-preset]').addEventListener('click', async () => {
      const ok = window.confirmDialog
        ? (await window.confirmDialog({
          title: `Hapus preset "${pr.name}"?`,
          text: 'Preset ini akan dihapus dari akunmu.',
          confirmButtonText: 'Ya, hapus',
        })).isConfirmed
        : window.confirm(`Hapus preset "${pr.name}"?`);
      if (!ok) return;

      try {
        const res = await fetch(`${cfg.routes.presetDestroy}/${pr.id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-TOKEN': cfg.csrf, Accept: 'application/json' },
        });
        if (!res.ok) throw new Error('Gagal menghapus preset.');
        const idx = presetsList.findIndex((item) => Number(item.id) === Number(pr.id));
        if (idx !== -1) presetsList.splice(idx, 1);
        renderEditorPresets();
        toast('info', `Preset "${pr.name}" dihapus.`);
      } catch (e) {
        toast('error', e.message || 'Gagal menghapus preset.');
      }
    });

    wrap.appendChild(pill);
  });
}

async function deleteCurrentDraft() {
  if (!cfg.auth || !state.photoId) return;
  const ok = window.confirmDialog
    ? (await window.confirmDialog({
      title: `Hapus draft "${state.originalName}"?`,
      text: 'Draft foto ini akan dihapus dari Draft Foto Saya.',
      confirmButtonText: 'Ya, hapus',
    })).isConfirmed
    : window.confirm(`Hapus draft "${state.originalName}"?`);
  if (!ok) return;

  try {
    if (state.autoSaveTimer) {
      clearTimeout(state.autoSaveTimer);
      state.autoSaveTimer = null;
    }
    const res = await fetch(`${cfg.routes.galleryDestroy}/${state.photoId}`, {
      method: 'DELETE',
      headers: { 'X-CSRF-TOKEN': cfg.csrf, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('Gagal menghapus draft foto.');

    state.img = null;
    state.file = null;
    state.photoId = null;
    state.originalName = '';
    state.dirty = false;
    state.params = emptyParams();
    state.geo = { rotate: 0, ratio: 'free' };
    state.effects = defaultEffects();
    state.masks = [];
    state.activeMaskId = null;
    state.maskSeq = 0;
    state.history = [];
    state.future = [];
    state.lastAutoChanges = [];
    state.lastAutoDiagnosis = '';

    await clearLocalRecovery();
    syncEditorUrl(null);
    $('btnDeleteCurrentDraft')?.classList.add('d-none');
    setEditorHasPhoto(false);
    syncAllUI();
    toast('success', 'Draft foto berhasil dihapus.');
  } catch (e) {
    toast('error', e.message || 'Gagal menghapus draft foto.');
  }
}

/* ================================================================== */
/* Export Full-Resolution Photo + Optional Recipe PDF                 */
/* ================================================================== */
function renderFullResCanvas() {
  const full = geometryCanvas(state.img, state.geo, 0);
  const fctx = full.getContext('2d', { willReadFrequently: true });
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  const imgData = fctx.getImageData(0, 0, full.width, full.height);
  applyAdjust(imgData, activeEffectiveParams());
  fctx.putImageData(imgData, 0, 0);
  const preMaskFull = document.createElement('canvas');
  preMaskFull.width = full.width;
  preMaskFull.height = full.height;
  preMaskFull.getContext('2d').drawImage(full, 0, 0);
  applyMasks(fctx, full.width, full.height, state.masks, preMaskFull);
  applyEffects(fctx, full.width, full.height, state.effects);
  return full;
}

function updateExportPreviewMeta() {
  const thumb = $('exportThumb');
  const fileLbl = $('exportFileLabel');
  const metaLbl = $('exportMetaLabel');
  const cleanTitle = (state.originalName || 'foto-moodly').replace(/\.[^.]+$/, '');

  if (thumb && state.baseData) {
    const needsClean = Boolean(state.mode === 'masking' && state.showMaskOverlay && getActiveMask()?.visible !== false && !state.showingBefore);
    if (needsClean) renderCanvas(false, { suppressMaskOverlay: true });
    thumb.src = canvas.toDataURL('image/jpeg', 0.7);
    if (needsClean) renderCanvas(false);
  }
  if (fileLbl) fileLbl.textContent = `${cleanTitle}-moodly.${state.exportExt}`;

  if (state.img && metaLbl) {
    const fullProbe = geometryCanvas(state.img, state.geo, 0);
    const pixels = fullProbe.width * fullProbe.height;
    const estFactor = state.exportFmt === 'image/png' ? 1.15 : state.exportFmt === 'image/webp' ? 0.16 * state.exportQuality : 0.24 * state.exportQuality;
    const kb = Math.max(24, Math.round((pixels * estFactor) / 1024));
    const sizeText = kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
    metaLbl.textContent = `${fullProbe.width} × ${fullProbe.height} px · Perkiraan ~${sizeText}`;
  }

  const includePdf = $('exportIncludeRecipe')?.checked;
  const cta = $('exportCtaLabel');
  if (cta) cta.textContent = includePdf ? 'Unduh Foto & Resep' : 'Unduh Foto';
}

async function performExport() {
  if (!state.img) return;
  const btn = $('btnConfirmExport');
  if (btn) btn.disabled = true;

  try {
    const cleanTitle = (state.originalName || 'foto-moodly').replace(/\.[^.]+$/, '');
    const full = renderFullResCanvas();
    const blob = await new Promise((resolve) =>
      full.toBlob((b) => resolve(b), state.exportFmt, state.exportFmt === 'image/png' ? undefined : state.exportQuality),
    );
    if (!blob) throw new Error('Gagal merender file gambar.');

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanTitle}-moodly.${state.exportExt}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    const includePdf = $('exportIncludeRecipe')?.checked;
    if (includePdf && cfg.routes?.recipePdf) {
      const mood = moodsList.find((m) => Number(m.id) === Number(state.moodId));
      const smallBefore = geometryCanvas(state.img, state.geo, 420).toDataURL('image/jpeg', 0.72);
      const smallAfterCanvas = document.createElement('canvas');
      const ratio = 420 / Math.max(full.width, full.height);
      smallAfterCanvas.width = Math.round(full.width * Math.min(1, ratio));
      smallAfterCanvas.height = Math.round(full.height * Math.min(1, ratio));
      smallAfterCanvas.getContext('2d').drawImage(full, 0, 0, smallAfterCanvas.width, smallAfterCanvas.height);
      const smallAfter = smallAfterCanvas.toDataURL('image/jpeg', 0.75);
      const safeMode = dbSafeMode();

      const res = await fetch(cfg.routes.recipePdf, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': cfg.csrf,
          Accept: 'application/pdf',
        },
        body: JSON.stringify({
          original_name: state.originalName,
          mode: safeMode,
          mood_name: safeMode === 'mood' ? (mood?.name || null) : null,
          mood_intensity: state.intensity,
          adjustments: activeEffectiveParams(),
          crop_ratio: state.geo.ratio === 'free' ? null : state.geo.ratio,
          rotation: state.geo.rotate || 0,
          ai_analysis: buildAiAnalysisPayload(),
          before: smallBefore,
          after: smallAfter,
        }),
      });
      if (res.ok) {
        const pdfBlob = await res.blob();
        const pdfUrl = URL.createObjectURL(pdfBlob);
        const pa = document.createElement('a');
        pa.href = pdfUrl;
        pa.download = `resep-${cleanTitle}.pdf`;
        document.body.appendChild(pa);
        pa.click();
        pa.remove();
        setTimeout(() => URL.revokeObjectURL(pdfUrl), 1500);
      }
    }

    let draftResult = null;
    if (cfg.auth) {
      const cta = $('exportCtaLabel');
      if (cta) cta.textContent = 'Menyimpan ke Draft...';
      draftResult = await saveDraft({ silent: true });
    } else {
      storePendingGuestDraft();
    }

    closeModals();
    updateExportPreviewMeta();

    if (cfg.auth) {
      if (draftResult?.ok) {
        toast(
          'success',
          includePdf
            ? 'Foto & Resep diunduh, otomatis masuk ke Draft Foto Saya!'
            : 'Foto diunduh & otomatis masuk ke Draft Foto Saya!',
          { label: 'Lihat Draft →', href: cfg.routes.gallery },
        );
      } else {
        toast('error', `Foto berhasil diunduh, tapi gagal masuk ke Draft: ${draftResult?.error || 'coba simpan manual.'}`);
      }
    } else {
      toast(
        'info',
        includePdf
          ? 'Foto & Resep diunduh! Masuk dulu agar otomatis tersimpan ke Draft.'
          : 'Foto berhasil diunduh! Masuk dulu agar otomatis tersimpan ke Draft.',
        { label: 'Masuk →', href: cfg.routes.login },
      );
    }
  } catch (err) {
    toast('error', err.message || 'Gagal mengekspor foto.');
  } finally {
    if (btn) btn.disabled = false;
    updateExportPreviewMeta();
  }
}

/* ================================================================== */
/* Event Wiring                                                       */
/* ================================================================== */
function wireEvents() {
  document.querySelectorAll('[data-mode-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetMode = btn.dataset.modeTab;
      const runFreshAuto = targetMode === 'otomatis' && isNeutral(state.params);
      setMode(targetMode, { applyDefaults: runFreshAuto, animateAuto: runFreshAuto });
    });
  });

  document.querySelectorAll('[data-switch-mode]').forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.switchMode));
  });

  $('btnTopUpload')?.addEventListener('click', () => openModal('modalUpload'));
  $('btnTopUploadMobile')?.addEventListener('click', () => openModal('modalUpload'));
  $('btnPickFile')?.addEventListener('click', (e) => {
    e.stopPropagation();
    $('file')?.click();
  });
  $('file')?.addEventListener('change', (e) => {
    handlePickedFile(e.target.files?.[0]);
    e.target.value = '';
  });

  const bindDropTarget = (el) => {
    if (!el) return;
    el.addEventListener('click', () => $('file')?.click());
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file')?.click(); }
    });
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('is-over'); });
    el.addEventListener('dragleave', () => el.classList.remove('is-over'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('is-over');
      handlePickedFile(e.dataTransfer?.files?.[0]);
    });
  };
  bindDropTarget($('dropzone'));
  bindDropTarget($('emptyCanvasState'));
  $('btnEmptyUpload')?.addEventListener('click', (e) => {
    e.stopPropagation();
    $('file')?.click();
  });

  document.querySelectorAll('[data-pick-mode]').forEach((card) => {
    card.addEventListener('click', () => {
      state.pendingModePick = card.dataset.pickMode;
      document.querySelectorAll('[data-pick-mode]').forEach((c) => c.classList.toggle('is-selected', c === card));
    });
  });
  $('btnChangePhotoFromPick')?.addEventListener('click', () => openModal('modalUpload'));
  $('btnConfirmModePick')?.addEventListener('click', () => {
    closeModals();
    const chosen = state.pendingModePick || 'otomatis';
    setMode(chosen, { applyDefaults: chosen !== 'manual', animateAuto: chosen === 'otomatis' });
  });

  $('btnReAuto')?.addEventListener('click', () => runAutoAnalysis({ withOverlay: true }));

  $('moodIntensity')?.addEventListener('input', (e) => {
    applyMood(state.moodId, Number(e.target.value), { recordHistory: false });
  });
  $('moodIntensity')?.addEventListener('change', () => { if (state.img) pushHistory(); });
  $('otherMoods')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-mood-id]');
    if (!chip || state.img) return;
    requirePhotoOrPrompt();
  });

  document.querySelectorAll('[data-acc-toggle]').forEach((hdr) => {
    hdr.addEventListener('click', () => {
      hdr.closest('.m-acc-group')?.classList.toggle('is-collapsed');
    });
  });

  document.querySelectorAll('[data-slider]').forEach((input) => {
    const key = input.dataset.slider;
    const item = input.closest('.m-slider-item');

    const activate = () => {
      document.querySelectorAll('.m-slider-item.is-active').forEach((el) => {
        if (el !== item) el.classList.remove('is-active');
      });
      item?.classList.add('is-active');
    };

    input.addEventListener('focus', activate);
    input.addEventListener('pointerdown', activate);
    input.addEventListener('input', () => {
      if (!requirePhotoOrPrompt()) {
        input.value = 0;
        setRangeFill(input);
        return;
      }
      activate();
      state.params[key] = Number(input.value);
      const effVal = activeEffectiveParams()[key];
      const valEl = $(`val-${key}`);
      if (valEl) valEl.textContent = fmtSigned(effVal);
      setRangeFill(input);
      const activeCount = KEYS.filter((k) => activeEffectiveParams()[k] !== 0).length;
      const badge = $('manualActiveCount');
      if (badge) badge.textContent = `${activeCount} aktif`;
      scheduleRender(true);
      markDirty();
    });
    input.addEventListener('change', () => {
      pushHistory();
      syncAutoPanel();
      syncMoodPanel();
    });
  });

  document.querySelectorAll('[data-reset-slider]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.resetSlider;
      state.params[k] = 0;
      pushHistory();
      syncAllUI();
      renderCanvas(true);
      markDirty();
    });
  });

  $('btnResetAll')?.addEventListener('click', () => {
    state.params = emptyParams();
    state.effects = defaultEffects();
    state.masks = [];
    state.activeMaskId = null;
    pushHistory();
    syncAllUI();
    renderCanvas(true);
    markDirty();
    toast('info', 'Semua slider, efek AI, dan masking dikembalikan ke awal.');
  });

  renderEditorPresets();
  $('btnDeleteCurrentDraft')?.addEventListener('click', deleteCurrentDraft);

  // Masking Panel Controls (12 jenis masking)
  document.querySelectorAll('[data-add-mask]').forEach((btn) => {
    btn.addEventListener('click', () => addMask(btn.dataset.addMask));
  });
  $('btnCloseMaskPicker')?.addEventListener('click', () => {
    state.maskPickerOpen = false;
    syncMaskPanel();
    renderCanvas(false);
  });

  const bindMaskRange = (id, valId, prop, allowedTypes, onAfter = null) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const m = getActiveMask();
      if (!m || !allowedTypes.includes(m.type)) return;
      const v = Number(e.target.value);
      m[prop] = v;
      const isGrad = m.type === 'linear' || m.type === 'radial';
      if (!isGrad || !isMaskAdjustmentActive(m.adjustments)) {
        state.showMaskOverlay = true;
      }
      const lbl = $(valId);
      if (lbl) lbl.textContent = `${v}%`;
      setRangeFill(e.target);
      if (onAfter) onAfter(m);
      scheduleRender(true);
      markDirty();
    });
    el.addEventListener('change', () => pushHistory());
  };

  bindMaskRange('maskAutoSens', 'maskAutoSensVal', 'sensitivity', ['subject', 'sky', 'background']);
  bindMaskRange('maskAutoFeather', 'maskAutoFeatherVal', 'feather', ['subject', 'sky', 'background']);

  document.querySelectorAll('[data-landscape-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = getActiveMask();
      if (!m || m.type !== 'landscape') return;
      m.target = btn.dataset.landscapeTarget;
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
    });
  });
  bindMaskRange('maskLandSens', 'maskLandSensVal', 'sensitivity', ['landscape']);
  bindMaskRange('maskLandFeather', 'maskLandFeatherVal', 'feather', ['landscape']);

  bindMaskRange('maskObjTol', 'maskObjTolVal', 'tolerance', ['object']);
  bindMaskRange('maskObjRad', 'maskObjRadVal', 'radius', ['object']);
  bindMaskRange('maskObjFeather', 'maskObjFeatherVal', 'feather', ['object']);

  bindMaskRange('maskColorTol', 'maskColorTolVal', 'tolerance', ['color_range']);
  bindMaskRange('maskColorFeather', 'maskColorFeatherVal', 'feather', ['color_range']);

  const updateLumBar = (m) => {
    const lo = Math.min(m.minLum ?? 55, m.maxLum ?? 100);
    const hi = Math.max(m.minLum ?? 55, m.maxLum ?? 100);
    const win = $('maskLumBarWindow');
    if (win) { win.style.left = `${lo}%`; win.style.width = `${Math.max(2, hi - lo)}%`; }
  };
  document.querySelectorAll('[data-lum-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = getActiveMask();
      if (!m || m.type !== 'luminance_range') return;
      const [lo, hi] = btn.dataset.lumPreset.split(',').map(Number);
      m.minLum = lo;
      m.maxLum = hi;
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
    });
  });
  bindMaskRange('maskLumMin', 'maskLumMinVal', 'minLum', ['luminance_range'], updateLumBar);
  bindMaskRange('maskLumMax', 'maskLumMaxVal', 'maxLum', ['luminance_range'], updateLumBar);
  bindMaskRange('maskLumFeather', 'maskLumFeatherVal', 'feather', ['luminance_range']);

  const updateDepthBar = (m) => {
    const lo = Math.min(m.minDepth ?? 0, m.maxDepth ?? 48);
    const hi = Math.max(m.minDepth ?? 0, m.maxDepth ?? 48);
    const win = $('maskDepthBarWindow');
    if (win) { win.style.left = `${lo}%`; win.style.width = `${Math.max(2, hi - lo)}%`; }
  };
  document.querySelectorAll('[data-depth-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = getActiveMask();
      if (!m || m.type !== 'depth_range') return;
      const [lo, hi] = btn.dataset.depthPreset.split(',').map(Number);
      m.minDepth = lo;
      m.maxDepth = hi;
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
    });
  });
  bindMaskRange('maskDepthMin', 'maskDepthMinVal', 'minDepth', ['depth_range'], updateDepthBar);
  bindMaskRange('maskDepthMax', 'maskDepthMaxVal', 'maxDepth', ['depth_range'], updateDepthBar);
  bindMaskRange('maskDepthFeather', 'maskDepthFeatherVal', 'feather', ['depth_range']);

  document.querySelectorAll('[data-people-part]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = getActiveMask();
      if (!m || m.type !== 'people') return;
      m.part = btn.dataset.peoplePart;
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
    });
  });
  bindMaskRange('maskPeopleSens', 'maskPeopleSensVal', 'sensitivity', ['people']);
  bindMaskRange('maskPeopleFeather', 'maskPeopleFeatherVal', 'feather', ['people']);

  $('maskInvertToggle')?.addEventListener('change', (e) => {
    const m = getActiveMask();
    if (!m) return;
    m.invert = e.target.checked;
    state.showMaskOverlay = true;
    pushHistory();
    syncMaskPanel();
    renderCanvas(true);
    markDirty();
  });

  // Rapikan Masking (+ Tambah / - Kurangi) untuk semua jenis masking
  document.querySelectorAll('[data-refine-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetMode = btn.dataset.refineMode === 'erase' ? 'erase' : 'add';
      state.refineMode = state.refineMode === targetMode ? null : targetMode;
      if (state.refineMode) state.showMaskOverlay = true;
      syncMaskPanel();
      renderCanvas(false);
    });
  });
  $('btnClearRefineStrokes')?.addEventListener('click', () => {
    const m = getActiveMask();
    if (!m) return;
    m.refineStrokes = [];
    state.showMaskOverlay = true;
    pushHistory();
    syncMaskPanel();
    renderCanvas(true);
    markDirty();
    toast('info', 'Sapuan rapikan direset ke deteksi awal.');
  });
  $('maskRefineSize')?.addEventListener('input', (e) => {
    state.refineSize = Number(e.target.value);
    const lbl = $('maskRefineSizeVal');
    if (lbl) lbl.textContent = `${state.refineSize}%`;
    setRangeFill(e.target);
  });
  $('maskRefineFeather')?.addEventListener('input', (e) => {
    state.refineFeather = Number(e.target.value);
    const lbl = $('maskRefineFeatherVal');
    if (lbl) lbl.textContent = `${state.refineFeather}%`;
    setRangeFill(e.target);
  });

  document.querySelectorAll('[data-brush-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.brushMode = btn.dataset.brushMode === 'erase' ? 'erase' : 'add';
      syncMaskPanel();
      updateMaskOverlayUI(false);
    });
  });
  $('btnClearMaskStrokes')?.addEventListener('click', () => {
    const m = getActiveMask();
    if (!m || m.type !== 'brush') return;
    m.strokes = [];
    pushHistory();
    renderCanvas(true);
    markDirty();
    toast('info', 'Sapuan kuas dibersihkan.');
  });
  $('maskBrushSize')?.addEventListener('input', (e) => {
    state.brushSize = Number(e.target.value);
    const lbl = $('maskBrushSizeVal');
    if (lbl) lbl.textContent = `${state.brushSize}%`;
    setRangeFill(e.target);
  });
  $('maskBrushFeather')?.addEventListener('input', (e) => {
    state.brushFeather = Number(e.target.value);
    const lbl = $('maskBrushFeatherVal');
    if (lbl) lbl.textContent = `${state.brushFeather}%`;
    setRangeFill(e.target);
  });

  $('btnRedrawRadial')?.addEventListener('click', () => {
    const m = getActiveMask();
    if (!m || m.type !== 'radial') return;
    m.placed = false;
    syncMaskPanel();
    renderCanvas(false);
    toast('info', 'Klik dan seret di foto untuk menarik ulang Gradien Radial.');
  });
  bindMaskRange('maskRadialRx', 'maskRadialRxVal', 'rx', ['radial']);
  bindMaskRange('maskRadialRy', 'maskRadialRyVal', 'ry', ['radial']);
  $('maskRadialAngle')?.addEventListener('input', (e) => {
    const m = getActiveMask();
    if (!m || m.type !== 'radial') return;
    m.angle = Number(e.target.value);
    const lbl = $('maskRadialAngleVal');
    if (lbl) lbl.textContent = `${m.angle}°`;
    setRangeFill(e.target);
    scheduleRender(true);
    markDirty();
  });
  $('maskRadialAngle')?.addEventListener('change', () => pushHistory());
  bindMaskRange('maskRadialFeather', 'maskRadialFeatherVal', 'feather', ['radial']);

  $('btnRedrawLinear')?.addEventListener('click', () => {
    const m = getActiveMask();
    if (!m || m.type !== 'linear') return;
    m.placed = false;
    syncMaskPanel();
    renderCanvas(false);
    toast('info', 'Klik dan seret di foto untuk menarik ulang Gradien Linier.');
  });
  document.querySelectorAll('[data-linear-angle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = getActiveMask();
      if (!m || m.type !== 'linear') return;
      m.angle = Number(btn.dataset.linearAngle);
      m.placed = true;
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
    });
  });
  $('maskLinearAngle')?.addEventListener('input', (e) => {
    const m = getActiveMask();
    if (!m || m.type !== 'linear') return;
    m.angle = Number(e.target.value);
    const lbl = $('maskLinearAngleVal');
    if (lbl) lbl.textContent = `${m.angle}°`;
    setRangeFill(e.target);
    document.querySelectorAll('[data-linear-angle]').forEach((b) => {
      b.classList.toggle('is-active', Math.abs(Number(b.dataset.linearAngle) - m.angle) <= 8);
    });
    scheduleRender(true);
    markDirty();
  });
  $('maskLinearAngle')?.addEventListener('change', () => pushHistory());
  bindMaskRange('maskLinearSpan', 'maskLinearSpanVal', 'span', ['linear']);

  $('btnResetMaskAdj')?.addEventListener('click', () => {
    const m = getActiveMask();
    if (!m) return;
    m.adjustments = emptyMaskAdjustments();
    state.showMaskOverlay = true;
    pushHistory();
    syncMaskPanel();
    renderCanvas(true);
    markDirty();
    toast('info', `Adjustment pada ${m.name} direset ke 0.`);
  });

  document.querySelectorAll('[data-natural-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.naturalGuard = !state.naturalGuard;
      pushHistory();
      syncAllUI();
      renderCanvas(true);
      toast('info', state.naturalGuard
        ? 'Batas Natural aktif: slider dijaga di rentang halus.'
        : 'Rentang Penuh aktif: semua slider bebas hingga 100.');
    });
  });

  document.querySelectorAll('[data-save-draft]').forEach((btn) => {
    btn.addEventListener('click', () => saveDraft());
  });
  $('btnOpenSavePreset')?.addEventListener('click', openSavePresetModal);
  $('btnConfirmSavePreset')?.addEventListener('click', confirmSavePreset);
  $('presetNameInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); confirmSavePreset(); }
  });

  $('btnGuestExportAnyway')?.addEventListener('click', () => {
    updateExportPreviewMeta();
    openModal('modalExport');
  });

  const doUndo = () => {
    if (state.history.length <= 1) return;
    const curr = state.history.pop();
    state.future.push(curr);
    restoreSnapshot(state.history[state.history.length - 1]);
  };
  const doRedo = () => {
    if (state.future.length === 0) return;
    const next = state.future.pop();
    state.history.push(next);
    restoreSnapshot(next);
  };
  $('btnUndo')?.addEventListener('click', doUndo);
  $('btnRedo')?.addEventListener('click', doRedo);
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      doUndo();
    } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      doRedo();
    } else if (e.key === 'Escape') {
      closeModals();
      $('aiPopover')?.classList.remove('is-open');
    }
  });

  const holdPill = $('holdBeforePill');
  const holdLabel = $('holdBeforeLabel');
  const showBefore = (on) => {
    if (state.showingBefore === on) return;
    state.showingBefore = on;
    holdPill?.classList.toggle('is-active', on);
    if (holdLabel) {
      holdLabel.textContent = on
        ? 'Menampilkan foto asli'
        : ((isAnyBrushActive() || isCanvasPickMaskActive() || isGradientDrawActive()) ? 'Tahan tombol ini untuk lihat asli' : 'Tahan foto untuk lihat aslinya');
    }
    renderCanvas(false);
  };
  [holdPill, canvas].forEach((target) => {
    if (!target) return;
    target.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (target === canvas && (isAnyBrushActive() || isCanvasPickMaskActive() || isGradientDrawActive())) return;
      showBefore(true);
    });
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => {
    window.addEventListener(ev, () => showBefore(false));
  });

  // Canvas Brush Painting, Gradient Click-Drag Creation & Cursor Preview (Masking Mode)
  const stage = $('photoStage');
  const brushCursor = $('brushCursor');
  let activeStroke = null;
  let gradientDraw = null;
  const r3 = (n) => Math.round(n * 1000) / 1000;

  const updateBrushCursorVisual = (clientX, clientY) => {
    if (!brushCursor || !stage || !isAnyBrushActive()) {
      if (brushCursor) brushCursor.style.display = 'none';
      return;
    }
    const sRect = stage.getBoundingClientRect();
    const cRect = canvas.getBoundingClientRect();
    if (!cRect.width || !cRect.height) return;
    const isRef = isRefineBrushActive();
    const szPct = isRef ? state.refineSize : state.brushSize;
    const isEr = isRef ? state.refineMode === 'erase' : state.brushMode === 'erase';
    const dia = Math.max(12, ((szPct / 100) * 0.36) * Math.min(cRect.width, cRect.height));
    brushCursor.style.display = 'block';
    brushCursor.style.width = `${dia.toFixed(1)}px`;
    brushCursor.style.height = `${dia.toFixed(1)}px`;
    brushCursor.style.left = `${(clientX - sRect.left).toFixed(1)}px`;
    brushCursor.style.top = `${(clientY - sRect.top).toFixed(1)}px`;
    brushCursor.classList.toggle('is-erase', isEr);
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const m = getActiveMask();
    const rect = canvas.getBoundingClientRect();
    if (!m || !rect.width || !rect.height) return;

    // Prioritas 1: Kuas rapikan universal (+ Tambah / - Kurangi) pada mask mana saja
    if (isRefineBrushActive()) {
      e.preventDefault();
      state.showMaskOverlay = true;
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      activeStroke = {
        mode: state.refineMode,
        size: Number(((state.refineSize / 100) * 0.36).toFixed(4)),
        feather: Number((state.refineFeather / 100).toFixed(2)),
        points: [[r3(nx), r3(ny)]],
      };
      if (!Array.isArray(m.refineStrokes)) m.refineStrokes = [];
      m.refineStrokes.push(activeStroke);
      canvas.setPointerCapture(e.pointerId);
      updateBrushCursorVisual(e.clientX, e.clientY);
      scheduleRender(false);
      return;
    }

    if (isGradientDrawActive()) {
      e.preventDefault();
      const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));
      gradientDraw = { mask: m, startX: nx, startY: ny, moved: false };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    if (isCanvasPickMaskActive()) {
      e.preventDefault();
      state.showMaskOverlay = true;
      const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
      const sampled = sampleImageAt(getMaskSourceCanvas(), nx, ny);
      if (m.type === 'object') {
        m.x = r3(nx);
        m.y = r3(ny);
      } else if (m.type === 'color_range') {
        m.x = r3(nx);
        m.y = r3(ny);
        m.color = sampled.color;
      } else if (m.type === 'luminance_range') {
        m.minLum = Math.max(0, sampled.lum - 18);
        m.maxLum = Math.min(100, sampled.lum + 18);
      } else if (m.type === 'depth_range') {
        m.minDepth = Math.max(0, sampled.depth - 22);
        m.maxDepth = Math.min(100, sampled.depth + 22);
      }
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
      return;
    }

    if (!isBrushMaskActive()) return;
    e.preventDefault();
    state.showMaskOverlay = true;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    activeStroke = {
      mode: state.brushMode,
      size: Number(((state.brushSize / 100) * 0.36).toFixed(4)),
      feather: Number((state.brushFeather / 100).toFixed(2)),
      points: [[r3(nx), r3(ny)]],
    };
    if (!Array.isArray(m.strokes)) m.strokes = [];
    m.strokes.push(activeStroke);
    canvas.setPointerCapture(e.pointerId);
    updateBrushCursorVisual(e.clientX, e.clientY);
    scheduleRender(false);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (isAnyBrushActive()) updateBrushCursorVisual(e.clientX, e.clientY);

    if (gradientDraw) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));
      const { mask: m, startX, startY } = gradientDraw;
      const cw = canvas.width || rect.width;
      const ch = canvas.height || rect.height;
      const sx = startX * cw;
      const sy = startY * ch;
      const ex = nx * cw;
      const ey = ny * ch;
      const dist = Math.hypot(ex - sx, ey - sy);
      if (dist < Math.min(cw, ch) * 0.015) return;

      gradientDraw.moved = true;
      m.placed = true;
      state.showMaskOverlay = true;

      if (m.type === 'linear') {
        m.x = r3(((sx + ex) / 2) / cw);
        m.y = r3(((sy + ey) / 2) / ch);
        m.angle = ((Math.round((Math.atan2(ey - sy, ex - sx) * 180) / Math.PI) % 360) + 360) % 360;
        m.span = Math.max(2, Math.min(100, Math.round(((dist / 2) / (Math.min(cw, ch) * 0.75)) * 100)));
      } else if (m.type === 'radial') {
        m.x = r3(startX);
        m.y = r3(startY);
        const dxN = Math.abs(nx - startX);
        const dyN = Math.abs(ny - startY);
        let rx = Math.max(4, Math.min(100, Math.round(dxN * 100)));
        let ry = Math.max(4, Math.min(100, Math.round(dyN * 100)));
        if (dyN < 0.025 && dxN > 0.04) {
          ry = Math.max(6, Math.min(100, Math.round(((dxN * cw * 0.72) / ch) * 100)));
        } else if (dxN < 0.025 && dyN > 0.04) {
          rx = Math.max(6, Math.min(100, Math.round(((dyN * ch * 0.72) / cw) * 100)));
        }
        m.rx = rx;
        m.ry = ry;
        m.angle = 0;
      }
      scheduleRender(false);
      return;
    }

    if (!activeStroke) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const last = activeStroke.points[activeStroke.points.length - 1];
    if (!last || Math.hypot(nx - last[0], ny - last[1]) >= 0.008) {
      activeStroke.points.push([r3(nx), r3(ny)]);
      scheduleRender(false);
    }
  });

  const finishCanvasDraw = () => {
    if (gradientDraw) {
      const finished = gradientDraw;
      gradientDraw = null;
      if (!finished.moved) {
        toast('info', 'Klik tahan lalu seret di atas foto untuk membentuk gradien.');
        return;
      }
      pushHistory();
      syncMaskPanel();
      renderCanvas(true);
      markDirty();
      return;
    }
    if (!activeStroke) return;
    activeStroke = null;
    pushHistory();
    syncMaskPanel();
    renderCanvas(true);
    markDirty();
  };
  canvas.addEventListener('pointerup', finishCanvasDraw);
  canvas.addEventListener('pointercancel', finishCanvasDraw);
  canvas.addEventListener('pointerleave', () => {
    if (!activeStroke && brushCursor) brushCursor.style.display = 'none';
  });

  // Draggable Center Handle (Move) for Radial, Linear, Object, Color Range
  const maskHandle = $('maskHandle');
  if (maskHandle && stage) {
    let draggingMask = false;
    const moveMaskHandle = (clientX, clientY) => {
      const m = getActiveMask();
      const rect = canvas.getBoundingClientRect();
      if (!m || !rect.width || !rect.height) return;
      const nx = Math.max(0.03, Math.min(0.97, (clientX - rect.left) / rect.width));
      const ny = Math.max(0.03, Math.min(0.97, (clientY - rect.top) / rect.height));
      if (m.type === 'radial' || m.type === 'linear' || m.type === 'object') {
        m.x = r3(nx);
        m.y = r3(ny);
      } else if (m.type === 'color_range') {
        m.x = r3(nx);
        m.y = r3(ny);
        const sampled = sampleImageAt(getMaskSourceCanvas(), nx, ny);
        m.color = sampled.color;
        const hex = rgbToHex(m.color);
        const sw = $('maskColorSwatch');
        const hexEl = $('maskColorHex');
        if (sw) sw.style.background = hex;
        if (hexEl) hexEl.textContent = hex;
      }
      scheduleRender(false);
    };
    maskHandle.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      draggingMask = true;
      maskHandle.setPointerCapture(e.pointerId);
    });
    maskHandle.addEventListener('pointermove', (e) => {
      if (draggingMask) moveMaskHandle(e.clientX, e.clientY);
    });
    const endMaskDrag = () => {
      if (!draggingMask) return;
      draggingMask = false;
      pushHistory();
      renderCanvas(true);
      markDirty();
    };
    maskHandle.addEventListener('pointerup', endMaskDrag);
    maskHandle.addEventListener('pointercancel', endMaskDrag);
  }

  // Draggable 360° Rotate Handle for Linear & Radial Gradients
  const rotateHandle = $('maskRotateHandle');
  if (rotateHandle && stage) {
    let rotatingMask = false;
    const rotateMaskAt = (clientX, clientY) => {
      const m = getActiveMask();
      const rect = canvas.getBoundingClientRect();
      if (!m || !rect.width || !rect.height) return;
      const cw = canvas.width || rect.width;
      const ch = canvas.height || rect.height;
      const mx = ((clientX - rect.left) / rect.width) * cw;
      const my = ((clientY - rect.top) / rect.height) * ch;
      const cx = (m.x ?? 0.5) * cw;
      const cy = (m.y ?? 0.5) * ch;
      const dx = mx - cx;
      const dy = my - cy;

      if (m.type === 'linear') {
        const ang = ((Math.round((Math.atan2(dy, dx) * 180) / Math.PI) % 360) + 360) % 360;
        const dist = Math.hypot(dx, dy);
        m.angle = ang;
        m.span = Math.max(2, Math.min(100, Math.round((dist / (Math.min(cw, ch) * 0.75)) * 100)));
        const aInp = $('maskLinearAngle');
        const aLbl = $('maskLinearAngleVal');
        if (aInp) { aInp.value = ang; setRangeFill(aInp); }
        if (aLbl) aLbl.textContent = `${ang}°`;
        const sInp = $('maskLinearSpan');
        const sLbl = $('maskLinearSpanVal');
        if (sInp) { sInp.value = m.span; setRangeFill(sInp); }
        if (sLbl) sLbl.textContent = `${m.span}%`;
        document.querySelectorAll('[data-linear-angle]').forEach((b) => {
          b.classList.toggle('is-active', Math.abs(Number(b.dataset.linearAngle) - ang) <= 8);
        });
      } else if (m.type === 'radial') {
        const ang = Math.round((Math.atan2(dx, -dy) * 180) / Math.PI);
        m.angle = Math.max(-180, Math.min(180, ang));
        const aInp = $('maskRadialAngle');
        const aLbl = $('maskRadialAngleVal');
        if (aInp) { aInp.value = m.angle; setRangeFill(aInp); }
        if (aLbl) aLbl.textContent = `${m.angle}°`;
      }
      scheduleRender(false);
    };
    rotateHandle.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      rotatingMask = true;
      rotateHandle.setPointerCapture(e.pointerId);
    });
    rotateHandle.addEventListener('pointermove', (e) => {
      if (rotatingMask) rotateMaskAt(e.clientX, e.clientY);
    });
    const endRotateDrag = () => {
      if (!rotatingMask) return;
      rotatingMask = false;
      pushHistory();
      renderCanvas(true);
      markDirty();
    };
    rotateHandle.addEventListener('pointerup', endRotateDrag);
    rotateHandle.addEventListener('pointercancel', endRotateDrag);
  }

  const sunHandle = $('sunHandle');
  if (sunHandle && stage) {
    let draggingSun = false;
    const moveSun = (clientX, clientY) => {
      const sun = findEffect('sunlight');
      const rect = canvas.getBoundingClientRect();
      if (!sun || !rect.width || !rect.height) return;
      sun.x = Math.max(0.03, Math.min(0.97, (clientX - rect.left) / rect.width));
      sun.y = Math.max(0.03, Math.min(0.97, (clientY - rect.top) / rect.height));
      scheduleRender(false);
    };
    sunHandle.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      draggingSun = true;
      sunHandle.setPointerCapture(e.pointerId);
    });
    sunHandle.addEventListener('pointermove', (e) => {
      if (draggingSun) moveSun(e.clientX, e.clientY);
    });
    sunHandle.addEventListener('pointerup', () => {
      if (!draggingSun) return;
      draggingSun = false;
      pushHistory();
      renderCanvas(true);
      markDirty();
    });
  }

  $('btnZoom')?.addEventListener('click', () => {
    state.zoomed = !state.zoomed;
    syncGeoToolbar();
  });
  $('btnRotate')?.addEventListener('click', () => {
    state.geo.rotate = ((state.geo.rotate || 0) + 90) % 360;
    rebuildBase();
    pushHistory();
    renderCanvas(true);
    markDirty();
  });
  $('btnGeoReset')?.addEventListener('click', () => {
    state.geo = { rotate: 0, ratio: 'free' };
    state.zoomed = false;
    rebuildBase();
    pushHistory();
    syncGeoToolbar();
    renderCanvas(true);
    markDirty();
  });
  document.querySelectorAll('[data-ratio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.geo.ratio = btn.dataset.ratio;
      rebuildBase();
      pushHistory();
      syncGeoToolbar();
      renderCanvas(true);
      markDirty();
    });
  });

  const aiPop = $('aiPopover');
  $('btnOpenAi')?.addEventListener('click', () => {
    aiPop?.classList.toggle('is-open');
    if (aiPop?.classList.contains('is-open')) setTimeout(() => $('aiInput')?.focus(), 50);
  });
  $('btnCloseAi')?.addEventListener('click', () => aiPop?.classList.remove('is-open'));
  $('aiForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('aiInput');
    if (!inp) return;
    const val = inp.value;
    inp.value = '';
    submitAiPrompt(val);
  });
  document.querySelectorAll('[data-ai-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => submitAiPrompt(chip.dataset.aiPrompt));
  });

  $('btnOpenExport')?.addEventListener('click', () => {
    updateExportPreviewMeta();
    openModal('modalExport');
  });
  document.querySelectorAll('[data-export-fmt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.exportFmt = btn.dataset.exportFmt;
      state.exportExt = btn.dataset.exportExt;
      document.querySelectorAll('[data-export-fmt]').forEach((b) => b.classList.toggle('is-active', b === btn));
      $('exportQualityWrap')?.classList.toggle('d-none', state.exportFmt === 'image/png');
      updateExportPreviewMeta();
    });
  });
  $('exportQuality')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    state.exportQuality = v / 100;
    const qLbl = $('exportQualityVal');
    if (qLbl) qLbl.textContent = `${v}%`;
    setRangeFill(e.target);
    updateExportPreviewMeta();
  });
  $('exportIncludeRecipe')?.addEventListener('change', (e) => {
    $('exportRecipeToggle')?.classList.toggle('is-checked', e.target.checked);
    updateExportPreviewMeta();
  });
  $('btnConfirmExport')?.addEventListener('click', performExport);

  // Flush auto-save saat tab ditutup, pindah tab, atau refresh (F5)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushAutoSaveOnExit();
  });
  window.addEventListener('pagehide', flushAutoSaveOnExit);
}

/* ================================================================== */
/* Bootstrap / Initial Route State                                    */
/* ================================================================== */
async function bootstrapEditor() {
  wireEvents();

  // Case 1: Membuka draft foto tersimpan dari tabel photos (GitHub schema)
  if (cfg.photo?.url) {
    clearLocalRecovery();
    const p = cfg.photo;
    state.mode = p.mode || 'manual';
    if (p.mood_id) state.moodId = p.mood_id;
    if (typeof p.mood_intensity === 'number') state.intensity = p.mood_intensity;
    state.params = { ...emptyParams(), ...(p.adjustments || {}) };
    state.geo = {
      rotate: Number(p.rotation || 0),
      ratio: p.crop_ratio || 'free',
    };
    const ai = p.ai_analysis || {};
    state.lastAutoDiagnosis = ai.diagnosis || '';
    state.lastAutoChanges = ai.changes || [];
    state.effects = normalizeEffectsList(ai.ai_effects ?? ai);
    state.masks = normalizeMasksList(ai.masks);
    state.activeMaskId = state.masks[0]?.id || null;
    state.maskSeq = state.masks.length;

    loadImageFromSource(p.url, {
      originalName: p.original_name,
      keepPhotoId: true,
      afterLoad: () => {
        pushHistory();
        setMode(state.mode, { applyDefaults: false });
        syncAllUI();
        renderCanvas(true);
        setStatusText('Tersimpan di Draft Foto Saya · auto-save aktif');
      },
    });
    return;
  }

  // Case 2: Editor baru -> cek apakah ada draft lokal akibat ter-refresh sebelum masuk DB
  const init = cfg.initial || {};
  const wantsFreshUpload = Boolean(init.upload || init.preset || init.mood || init.mode);

  if (!wantsFreshUpload) {
    const recovered = await loadLocalRecovery();
    if (recovered?.blob) {
      const objUrl = URL.createObjectURL(recovered.blob);
      const recoveredFile = new File([recovered.blob], recovered.originalName || 'foto-moodly.jpg', {
        type: recovered.blob.type || 'image/jpeg',
      });
      state.mode = recovered.mode || 'otomatis';
      if (recovered.moodId) state.moodId = recovered.moodId;
      if (typeof recovered.intensity === 'number') state.intensity = recovered.intensity;
      if (typeof recovered.naturalGuard === 'boolean') state.naturalGuard = recovered.naturalGuard;
      state.params = { ...emptyParams(), ...(recovered.params || {}) };
      state.geo = { rotate: 0, ratio: 'free', ...(recovered.geo || {}) };
      state.effects = normalizeEffectsList(recovered.effects);
      state.masks = normalizeMasksList(recovered.masks);
      state.activeMaskId = state.masks[0]?.id || null;
      state.maskSeq = state.masks.length;
      state.lastAutoDiagnosis = recovered.lastAutoDiagnosis || '';
      state.lastAutoChanges = recovered.lastAutoChanges || [];

      loadImageFromSource(objUrl, {
        originalName: recovered.originalName || 'foto-moodly.jpg',
        file: recoveredFile,
        afterLoad: () => {
          URL.revokeObjectURL(objUrl);
          pushHistory();
          setMode(state.mode, { applyDefaults: false });
          syncAllUI();
          renderCanvas(true);
          if (cfg.auth) {
            markDirty({ delay: 400 });
            toast('success', 'Editan terakhirmu dipulihkan & otomatis disimpan ke Draft Foto Saya.');
          } else {
            setStatusText('Dipulihkan otomatis · masuk untuk simpan permanen');
            toast('info', 'Editan terakhirmu dipulihkan otomatis dari browser.', { label: 'Masuk →', href: cfg.routes.login });
          }
        },
      });
      return;
    }
  }

  // Case 3: Mulai benar-benar kosong (tanpa foto contoh)
  setEditorHasPhoto(false);

  if (init.preset || init.mood || init.mode) {
    state.pendingInitial = {
      mode: init.mode || null,
      mood: init.mood || null,
      preset: init.preset || null,
    };

    const banner = $('uploadContextBanner');
    const bannerTxt = $('uploadContextText');
    let msg = '';
    if (init.preset) {
      const pr = presetsList.find((p) => Number(p.id) === Number(init.preset));
      if (pr) msg = `Preset "${pr.name}" akan langsung diterapkan setelah foto diunggah.`;
      setMode('manual');
    } else if (init.mood) {
      const needle = String(init.mood).toLowerCase();
      const matched = moodsList.find((m) => m.slug.toLowerCase() === needle || m.name.toLowerCase() === needle);
      if (matched) {
        state.moodId = matched.id;
        msg = `Mood ${matched.name} akan langsung diterapkan setelah foto diunggah.`;
      }
      setMode('mood');
    } else if (init.mode) {
      const lbl = init.mode === 'otomatis' ? 'Otomatis' : init.mode === 'mood' ? 'Mood' : 'Manual';
      msg = `Mode ${lbl} akan langsung dibuka setelah foto diunggah.`;
      setMode(init.mode);
    }
    if (msg && banner && bannerTxt) {
      bannerTxt.textContent = msg;
      banner.classList.remove('d-none');
      banner.classList.add('d-flex');
    }
  }

  syncAllUI();
  openModal('modalUpload');
}

bootstrapEditor();
