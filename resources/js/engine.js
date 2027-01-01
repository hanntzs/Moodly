// Mesin gambar Moodly: semua berjalan di browser, tanpa mengirim foto ke server.
// Key 11 slider mengikuti persis konstanta Photo::SLIDERS di skema database Moodly.

export const KEYS = [
  'terang',
  'ketegasan',
  'area_paling_terang',
  'area_paling_gelap',
  'hangat_dingin',
  'nuansa_hijau_ungu',
  'kekuatan_warna',
  'warna_lembut',
  'ketajaman',
  'gelap_di_tepi',
  'efek_butiran',
];

export const AI_EFFECT_META = {
  sunlight: {
    type: 'sunlight',
    label: 'Sinar Matahari',
    defaultStrength: 60,
    hasPosition: true,
    hint: 'Geser titik oranye di foto atau pilih arah cahaya.',
  },
  glow: {
    type: 'glow',
    label: 'Glow Lembut',
    defaultStrength: 55,
    hasPosition: false,
    hint: 'Cahaya halus dan sedikit berkabut.',
  },
  vignette_ai: {
    type: 'vignette_ai',
    label: 'Vignette Dramatis',
    defaultStrength: 55,
    hasPosition: false,
    hint: 'Pinggiran gelap agar mata fokus ke tengah.',
  },
  mist: {
    type: 'mist',
    label: 'Kabut Pagi',
    defaultStrength: 45,
    hasPosition: false,
    hint: 'Nuansa kabut tipis lembut di area bawah foto.',
  },
  flare: {
    type: 'flare',
    label: 'Suar Lensa',
    defaultStrength: 50,
    hasPosition: false,
    hint: 'Kilau cahaya hangat bergaya lensa sinematik.',
  },
  golden_hour: {
    type: 'golden_hour',
    label: 'Golden Hour',
    defaultStrength: 55,
    hasPosition: false,
    hint: 'Sapuan cahaya keemasan sore hari.',
  },
};

const POSITIVE_ONLY = new Set(['ketajaman', 'gelap_di_tepi', 'efek_butiran']);

export const emptyParams = () => Object.fromEntries(KEYS.map((k) => [k, 0]));

export const isNeutral = (p) => KEYS.every((k) => !p[k]);

export const defaultEffects = () => [];

export function normalizeEffectsList(raw) {
  if (Array.isArray(raw)) {
    return raw
      .filter((e) => e && AI_EFFECT_META[e.type] && Number(e.strength) > 0)
      .map((e) => ({
        id: e.id || `${e.type}-${Date.now()}`,
        type: e.type,
        label: AI_EFFECT_META[e.type].label,
        strength: clampInt(Number(e.strength) || AI_EFFECT_META[e.type].defaultStrength, 0, 100),
        ...(e.type === 'sunlight' ? { x: clamp01(e.x ?? 0.16), y: clamp01(e.y ?? 0.14) } : {}),
      }));
  }
  // Kompatibilitas mundur dengan format lama { sunlight, glow }
  const list = [];
  if (raw?.sunlight && raw.sunlight.enabled !== false && Number(raw.sunlight.strength) > 0) {
    list.push({
      id: 'sunlight-init',
      type: 'sunlight',
      label: AI_EFFECT_META.sunlight.label,
      strength: clampInt(raw.sunlight.strength, 0, 100),
      x: clamp01(raw.sunlight.x ?? 0.16),
      y: clamp01(raw.sunlight.y ?? 0.14),
    });
  }
  if (raw?.glow && Number(raw.glow) > 0) {
    list.push({
      id: 'glow-init',
      type: 'glow',
      label: AI_EFFECT_META.glow.label,
      strength: clampInt(raw.glow, 0, 100),
    });
  }
  return list;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));

/* ------------------------------------------------------------------ */
/* Analisis foto                                                       */
/* ------------------------------------------------------------------ */
export function analyze(imageData) {
  const d = imageData.data;
  const hist = new Array(256).fill(0);
  let r = 0, g = 0, b = 0, sat = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const R = d[i], G = d[i + 1], B = d[i + 2];
    const l = Math.round(0.2126 * R + 0.7152 * G + 0.0722 * B);
    hist[l]++;
    r += R; g += G; b += B;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    sat += mx === 0 ? 0 : (mx - mn) / mx;
    n++;
  }
  const pct = (q) => {
    let acc = 0;
    const t = n * q;
    for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= t) return i; }
    return 255;
  };
  let mean = 0;
  for (let i = 0; i < 256; i++) mean += i * hist[i];
  mean /= (n || 1);
  return {
    hist, mean, p5: pct(0.05), p95: pct(0.95),
    r: r / (n || 1), g: g / (n || 1), b: b / (n || 1), sat: sat / (n || 1),
  };
}

export function binHistogram(hist, bins = 28) {
  const out = new Array(bins).fill(0);
  const step = 256 / bins;
  hist.forEach((v, i) => { out[Math.min(bins - 1, Math.floor(i / step))] += v; });
  const total = out.reduce((a, b) => a + b, 0) || 1;
  return out.map((v) => +(v / total * 100).toFixed(2));
}

/* ------------------------------------------------------------------ */
/* Edit otomatis berbasis aturan                                       */
/* ------------------------------------------------------------------ */
export function autoParams(s, caps = {}) {
  const p = emptyParams();
  const changes = [];
  const cap = (k, v) => {
    const c = caps[k] ?? 25;
    return POSITIVE_ONLY.has(k) ? clampInt(v, 0, c) : clampInt(v, -c, c);
  };
  const set = (k, v, reason) => {
    v = cap(k, v);
    if (v === 0) return;
    p[k] = v;
    changes.push({ key: k, delta: v, reason });
  };

  const target = 128;
  if (Math.abs(s.mean - target) > 10) {
    set('terang', (target - s.mean) * 0.45,
      s.mean < target
        ? `Foto cenderung gelap (rata-rata ${Math.round(s.mean)}/255), diterangkan lembut.`
        : `Foto cenderung terlalu terang (rata-rata ${Math.round(s.mean)}/255), diturunkan sedikit.`);
  }

  const range = s.p95 - s.p5;
  if (range < 195) {
    set('ketegasan', (195 - range) * 0.22, `Rentang terang–gelap sempit (${range}/255), foto diberi ketegasan ringan.`);
  } else if (range > 245) {
    set('ketegasan', -8, 'Kontras sudah sangat kuat, dilembutkan agar lebih nyaman dilihat.');
  }

  if (s.p95 > 242) set('area_paling_terang', -(s.p95 - 232) * 2.6, 'Area paling terang hampir putih polos, detailnya diselamatkan.');
  if (s.p5 < 16) set('area_paling_gelap', (24 - s.p5) * 1.5, 'Area paling gelap hampir hitam pekat, detail bayangan dibuka.');

  const cast = s.b - s.r;
  if (Math.abs(cast) > 12) {
    set('hangat_dingin', cast * 0.35,
      cast > 0 ? 'Warna sedikit dingin/kebiruan, dihangatkan ringan.' : 'Warna cukup hangat, diseimbangkan sedikit.');
  }

  if (s.sat < 0.32) set('warna_lembut', (0.32 - s.sat) * 120, 'Warna terlihat agak pucat, dihidupkan secara lembut.');

  set('ketajaman', 12, 'Ketajaman ringan agar detail subjek lebih jernih.');

  let diagnosis = 'Pencahayaan foto sudah seimbang. Penyesuaian ringan diterapkan agar detail makin jernih.';
  if (s.mean < 110 && s.sat < 0.32) {
    diagnosis = 'Foto sedikit gelap dan warnanya agak pucat. Cahaya & warna lembut ditingkatkan secara natural.';
  } else if (s.mean < 110) {
    diagnosis = 'Foto cenderung redup. Area bayangan dibuka dan kecerahan dinaikkan agar subjek lebih hidup.';
  } else if (s.mean > 155) {
    diagnosis = 'Foto cukup terang. Area paling terang ditahan agar detail langit dan kulit tetap terjaga.';
  } else if (range < 180) {
    diagnosis = 'Foto terlihat agak datar. Ketegasan dan ketajaman ditambahkan tipis agar lebih berdimensi.';
  } else if (s.b - s.r > 15) {
    diagnosis = 'Nuansa foto agak dingin. Keseimbangan hangat dinaikkan tipis supaya lebih ramah dipandang.';
  }

  return { params: p, changes, diagnosis };
}

/* Batas Natural Guard saat mode Natural · Aktif */
export function clampNatural(params, rules = {}) {
  const out = { ...params };
  const defaults = {
    terang: 32,
    ketegasan: 30,
    area_paling_terang: 42,
    area_paling_gelap: 42,
    hangat_dingin: 28,
    nuansa_hijau_ungu: 22,
    kekuatan_warna: 26,
    warna_lembut: 32,
    ketajaman: 28,
    gelap_di_tepi: 38,
    efek_butiran: 35,
  };
  for (const k of KEYS) {
    const raw = Number(out[k] || 0);
    const limit = Math.max(defaults[k] ?? 30, Number(rules[k] ?? 0) + 10);
    out[k] = POSITIVE_ONLY.has(k) ? clampInt(raw, 0, limit) : clampInt(raw, -limit, limit);
  }
  return out;
}

/* Rekomendasi 2 mood paling cocok */
export function recommendMoods(s, moods) {
  const dark = s.mean < 105, bright = s.mean > 150;
  const warm = s.r - s.b > 12, cool = s.b - s.r > 12;
  const lowSat = s.sat < 0.28, flat = s.p95 - s.p5 < 170;
  const score = {
    cozy: (warm ? 2.2 : 0.4) + (!bright ? 1 : 0) + (lowSat ? 0.5 : 0),
    sinematik: (dark ? 2 : 0.6) + (cool ? 1 : 0) + (!flat ? 1 : 0) + 0.4,
    dreamy: (bright ? 2 : 0.2) + (flat ? 1 : 0) + (lowSat ? 0.5 : 0),
    moody: (dark ? 2.5 : 0) + (cool ? 1.5 : 0) + (lowSat ? 0.5 : 0),
    segar: (bright ? 1.5 : 0.3) + (!dark ? 1 : 0) + (s.sat > 0.3 ? 1 : 0.2),
    retro: (warm ? 1.5 : 0.2) + (flat ? 1 : 0) + (lowSat ? 1 : 0),
  };
  return moods
    .map((m) => ({ id: m.id, score: score[m.slug] ?? score[m.name?.toLowerCase()] ?? 0.3 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.id);
}

/* ------------------------------------------------------------------ */
/* Penerapan slider ke piksel                                          */
/* ------------------------------------------------------------------ */
export function applyAdjust(imageData, p) {
  const { width: w, height: h, data } = imageData;
  const ex = Math.pow(2, (p.terang || 0) / 68);
  const c = (p.ketegasan || 0) / 100;
  const cf = c >= 0 ? 1 + c * 1.15 : 1 + c * 0.78;
  const t = (p.hangat_dingin || 0) / 100;
  const ti = (p.nuansa_hijau_ungu || 0) / 100;
  const sh = (p.area_paling_gelap || 0) / 100;
  const hi = (p.area_paling_terang || 0) / 100;
  const sat = 1 + (p.kekuatan_warna || 0) / 100;
  const vib = (p.warna_lembut || 0) / 100;

  const toneOn = ex !== 1 || c || t || ti || sh || hi || sat !== 1 || vib;
  if (toneOn) {
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      if (t || ti) {
        r += t * 0.16 + ti * 0.06;
        b += -t * 0.16 + ti * 0.06;
        g += -ti * 0.10;
      }
      if (ex !== 1) { r *= ex; g *= ex; b *= ex; }
      if (sh || hi) {
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        let add = 0;
        if (sh) { const k = clamp01(1 - l * 2); add += sh * 0.52 * k * k; }
        if (hi) { const k = clamp01((l - 0.5) * 2); add += hi * 0.52 * k * k; }
        r += add; g += add; b += add;
      }
      if (c) { r = (r - 0.5) * cf + 0.5; g = (g - 0.5) * cf + 0.5; b = (b - 0.5) * cf + 0.5; }
      if (sat !== 1 || vib) {
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        let s = sat;
        if (vib) {
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          const cur = mx <= 0 ? 0 : clamp01((mx - mn) / mx);
          s *= 1 + vib * 1.15 * (1 - cur);
        }
        r = l + (r - l) * s; g = l + (g - l) * s; b = l + (b - l) * s;
      }
      data[i] = clamp01(r) * 255;
      data[i + 1] = clamp01(g) * 255;
      data[i + 2] = clamp01(b) * 255;
    }
  }

  if (p.ketajaman > 0) sharpen(imageData, (p.ketajaman / 100) * 1.9);

  const vig = (p.gelap_di_tepi || 0) / 100;
  const grain = (p.efek_butiran || 0) / 100;
  if (vig || grain) {
    const cx = w / 2, cy = h / 2, maxD = Math.hypot(cx, cy);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        let f = 1;
        if (vig) {
          const d = Math.hypot(x - cx, y - cy) / maxD;
          const k = clamp01((d - 0.30) / 0.75);
          f = 1 - vig * 0.94 * k * k * (3 - 2 * k);
        }
        let n = 0;
        if (grain) {
          let hsh = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
          hsh = Math.imul(hsh ^ (hsh >>> 13), 1274126177);
          n = (((hsh ^ (hsh >>> 16)) >>> 0) / 4294967295 - 0.5) * grain * 92;
        }
        data[i] = data[i] * f + n;
        data[i + 1] = data[i + 1] * f + n;
        data[i + 2] = data[i + 2] * f + n;
      }
    }
  }
  return imageData;
}

/* ------------------------------------------------------------------ */
/* Stack Efek Visual Asisten AI                                        */
/* ------------------------------------------------------------------ */
export function applyEffects(ctx, w, h, effectsInput) {
  const list = Array.isArray(effectsInput) ? effectsInput : normalizeEffectsList(effectsInput);
  if (!list.length) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  try {
  for (const eff of list) {
    const strength = Number(eff?.strength || 0);
    if (strength <= 0) continue;
    const s = clamp01(strength / 100);

    if (eff.type === 'sunlight') {
      const sx = clamp01(eff.x ?? 0.16) * w;
      const sy = clamp01(eff.y ?? 0.14) * h;
      const maxR = Math.hypot(w, h) * 0.92;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, maxR);
      halo.addColorStop(0, `rgba(255, 246, 214, ${(0.82 * s).toFixed(3)})`);
      halo.addColorStop(0.18, `rgba(255, 210, 132, ${(0.52 * s).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(244, 152, 82, ${(0.24 * s).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(244, 152, 82, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      const baseAngle = Math.atan2(h * 0.58 - sy, w * 0.55 - sx);
      const rayAngles = [-0.46, -0.24, -0.05, 0.14, 0.34, 0.55];
      rayAngles.forEach((offset, idx) => {
        const ang = baseAngle + offset;
        const spread = idx % 2 === 0 ? 0.07 : 0.045;
        const len = maxR * (idx % 2 === 0 ? 1.05 : 0.82);
        const x1 = sx + Math.cos(ang - spread) * len;
        const y1 = sy + Math.sin(ang - spread) * len;
        const x2 = sx + Math.cos(ang + spread) * len;
        const y2 = sy + Math.sin(ang + spread) * len;

        const beam = ctx.createLinearGradient(sx, sy, (x1 + x2) / 2, (y1 + y2) / 2);
        beam.addColorStop(0, `rgba(255, 244, 206, ${(0.34 * s).toFixed(3)})`);
        beam.addColorStop(0.45, `rgba(255, 204, 126, ${(0.14 * s).toFixed(3)})`);
        beam.addColorStop(1, 'rgba(255, 190, 110, 0)');

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fillStyle = beam;
        ctx.fill();
      });

      const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.min(w, h) * 0.18);
      core.addColorStop(0, `rgba(255, 252, 238, ${(0.9 * s).toFixed(3)})`);
      core.addColorStop(0.4, `rgba(255, 224, 158, ${(0.45 * s).toFixed(3)})`);
      core.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.min(w, h) * 0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else if (eff.type === 'glow') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const bloom = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.max(w, h) * 0.75);
      bloom.addColorStop(0, `rgba(255, 240, 225, ${(0.34 * s).toFixed(3)})`);
      bloom.addColorStop(0.65, `rgba(246, 215, 198, ${(0.18 * s).toFixed(3)})`);
      bloom.addColorStop(1, 'rgba(246, 215, 198, 0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (eff.type === 'vignette_ai') {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const rInner = Math.min(w, h) * 0.34;
      const rOuter = Math.hypot(w * 0.5, h * 0.5) * 1.05;
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, rInner, w * 0.5, h * 0.5, rOuter);
      vig.addColorStop(0, 'rgba(255, 255, 255, 1)');
      vig.addColorStop(0.65, `rgba(${Math.round(255 - 95 * s)}, ${Math.round(255 - 100 * s)}, ${Math.round(255 - 105 * s)}, 1)`);
      vig.addColorStop(1, `rgba(${Math.round(255 - 210 * s)}, ${Math.round(255 - 214 * s)}, ${Math.round(255 - 220 * s)}, 1)`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (eff.type === 'mist') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createLinearGradient(0, h, 0, h * 0.15);
      grad.addColorStop(0, `rgba(235, 242, 248, ${(0.56 * s).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(240, 244, 248, ${(0.22 * s).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(240, 244, 248, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (eff.type === 'flare') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const orbs = [
        { x: w * 0.22, y: h * 0.24, r: Math.min(w, h) * 0.16, col: [255, 198, 132], a: 0.42 },
        { x: w * 0.46, y: h * 0.48, r: Math.min(w, h) * 0.09, col: [255, 224, 178], a: 0.26 },
        { x: w * 0.68, y: h * 0.68, r: Math.min(w, h) * 0.13, col: [232, 138, 96], a: 0.30 },
        { x: w * 0.82, y: h * 0.80, r: Math.min(w, h) * 0.07, col: [255, 238, 194], a: 0.24 },
      ];
      orbs.forEach((o) => {
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
        g.addColorStop(0, `rgba(${o.col[0]}, ${o.col[1]}, ${o.col[2]}, ${(o.a * s).toFixed(3)})`);
        g.addColorStop(0.65, `rgba(${o.col[0]}, ${o.col[1]}, ${o.col[2]}, ${(o.a * 0.35 * s).toFixed(3)})`);
        g.addColorStop(1, `rgba(${o.col[0]}, ${o.col[1]}, ${o.col[2]}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    } else if (eff.type === 'golden_hour') {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      const gh = ctx.createLinearGradient(0, 0, w * 0.4, h);
      gh.addColorStop(0, `rgba(255, 178, 86, ${(0.72 * s).toFixed(3)})`);
      gh.addColorStop(0.55, `rgba(240, 128, 72, ${(0.42 * s).toFixed(3)})`);
      gh.addColorStop(1, `rgba(92, 68, 118, ${(0.28 * s).toFixed(3)})`);
      ctx.fillStyle = gh;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
  } finally {
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Interpreter Perintah Asisten AI (Bahasa Sehari-hari)                */
/* ------------------------------------------------------------------ */
export function interpretAiCommand(rawText, currentParams, currentEffects = [], moods = []) {
  const text = (rawText || '').toLowerCase().trim();
  const sliderDelta = {};
  const upsertEffects = [];
  const removeTypes = [];
  let matchedMood = null;

  if (!text) {
    return { reply: 'Tulis suasana atau efek yang kamu inginkan, ya.', sliderDelta, upsertEffects, removeTypes };
  }

  if (/\b(reset semua|awal|asli|hapus semua|batalkan semua)\b/.test(text) && !/(efek)/.test(text)) {
    return {
      reply: 'Semua slider dan efek AI sudah dikembalikan ke foto asli.',
      sliderDelta: {},
      upsertEffects: [],
      removeTypes: [],
      resetAll: true,
    };
  }

  if (/(hapus semua efek|matikan semua efek|bersihkan efek)/.test(text)) {
    return {
      reply: 'Semua efek visual AI sudah dihapus. Slider tetap dipertahankan.',
      sliderDelta: {},
      upsertEffects: [],
      removeTypes: Object.keys(AI_EFFECT_META),
    };
  }

  const isOff = /(hapus|matikan|hilangkan|tanpa)/.test(text);
  const existingSun = (Array.isArray(currentEffects) ? currentEffects : []).find((e) => e.type === 'sunlight');

  // 1. Sinar Matahari
  if (/(sinar|matahari|sun|berkas)/.test(text)) {
    if (isOff) {
      removeTypes.push('sunlight');
      return { reply: 'Efek Sinar Matahari sudah dihapus.', sliderDelta, upsertEffects, removeTypes };
    }
    let x = existingSun?.x ?? 0.16;
    let y = existingSun?.y ?? 0.14;
    if (text.includes('kanan atas')) { x = 0.84; y = 0.14; }
    else if (text.includes('kiri atas')) { x = 0.16; y = 0.14; }
    else if (text.includes('kanan bawah')) { x = 0.84; y = 0.82; }
    else if (text.includes('kiri bawah')) { x = 0.16; y = 0.82; }
    else if (text.includes('tengah')) { x = 0.5; y = 0.16; }

    const strength = text.includes('kuat') || text.includes('terik') ? 80 : 60;
    upsertEffects.push({ type: 'sunlight', label: AI_EFFECT_META.sunlight.label, strength, x, y });
    return {
      reply: 'Efek Sinar Matahari ditambahkan ke daftar Efek AI di panel kanan. Kamu bisa geser kekuatannya atau hapus kapan saja.',
      sliderDelta,
      upsertEffects,
      removeTypes,
      cardEffectType: 'sunlight',
    };
  }

  // 2. Glow Lembut
  if (/(glow|bercahaya)/.test(text)) {
    if (isOff) {
      removeTypes.push('glow');
      return { reply: 'Efek Glow Lembut sudah dihapus.', sliderDelta, upsertEffects, removeTypes };
    }
    upsertEffects.push({ type: 'glow', label: AI_EFFECT_META.glow.label, strength: 55 });
    return {
      reply: 'Efek Glow Lembut ditambahkan ke daftar Efek AI di panel kanan agar bisa kamu atur atau hapus satu per satu.',
      sliderDelta,
      upsertEffects,
      removeTypes,
      cardEffectType: 'glow',
    };
  }

  // 3. Vignette Dramatis
  if (/(vignette|tepi gelap|dramatis|fokus tengah)/.test(text)) {
    if (isOff) {
      removeTypes.push('vignette_ai');
      return { reply: 'Efek Vignette Dramatis sudah dihapus.', sliderDelta, upsertEffects, removeTypes };
    }
    upsertEffects.push({ type: 'vignette_ai', label: AI_EFFECT_META.vignette_ai.label, strength: 55 });
    return {
      reply: 'Efek Vignette Dramatis ditambahkan ke daftar Efek AI di panel kanan.',
      sliderDelta,
      upsertEffects,
      removeTypes,
      cardEffectType: 'vignette_ai',
    };
  }

  // 4. Kabut Pagi / Haze
  if (/(kabut|mist|haze|berkabut|pagi)/.test(text)) {
    if (isOff) {
      removeTypes.push('mist');
      return { reply: 'Efek Kabut Pagi sudah dihapus.', sliderDelta, upsertEffects, removeTypes };
    }
    upsertEffects.push({ type: 'mist', label: AI_EFFECT_META.mist.label, strength: 45 });
    return {
      reply: 'Efek Kabut Pagi ditambahkan ke daftar Efek AI di panel kanan.',
      sliderDelta,
      upsertEffects,
      removeTypes,
      cardEffectType: 'mist',
    };
  }

  // 5. Suar Lensa / Flare / Bokeh
  if (/(suar|flare|lensa|bokeh|light leak)/.test(text)) {
    if (isOff) {
      removeTypes.push('flare');
      return { reply: 'Efek Suar Lensa sudah dihapus.', sliderDelta, upsertEffects, removeTypes };
    }
    upsertEffects.push({ type: 'flare', label: AI_EFFECT_META.flare.label, strength: 50 });
    return {
      reply: 'Efek Suar Lensa ditambahkan ke daftar Efek AI di panel kanan.',
      sliderDelta,
      upsertEffects,
      removeTypes,
      cardEffectType: 'flare',
    };
  }

  // 6. Golden Hour
  if (/(golden hour|keemasan|cahaya sore|senja)/.test(text)) {
    if (isOff) {
      removeTypes.push('golden_hour');
      return { reply: 'Efek Golden Hour sudah dihapus.', sliderDelta, upsertEffects, removeTypes };
    }
    upsertEffects.push({ type: 'golden_hour', label: AI_EFFECT_META.golden_hour.label, strength: 55 });
    return {
      reply: 'Efek Golden Hour ditambahkan ke daftar Efek AI di panel kanan.',
      sliderDelta,
      upsertEffects,
      removeTypes,
      cardEffectType: 'golden_hour',
    };
  }

  // Mood names
  for (const m of moods) {
    if (text.includes(m.name.toLowerCase()) || text.includes(m.slug.toLowerCase())) {
      matchedMood = m;
      break;
    }
  }
  if (matchedMood) {
    return {
      reply: `Suasana ${matchedMood.name} diterapkan! Kamu bisa atur intensitasnya di tab Mood atau detailnya di Manual.`,
      sliderDelta: { ...(matchedMood.recipe || {}) },
      upsertEffects,
      removeTypes,
      matchedMood,
    };
  }

  // Penyesuaian slider bahasa sehari-hari
  const notes = [];
  if (/(hangat|kuning|sore)/.test(text)) {
    sliderDelta.hangat_dingin = clampInt((currentParams.hangat_dingin || 0) + 18, -100, 100);
    notes.push('Hangat-Dingin +18');
  }
  if (/(dingin|biru|sejuk|langit)/.test(text)) {
    sliderDelta.hangat_dingin = clampInt((currentParams.hangat_dingin || 0) - 16, -100, 100);
    sliderDelta.warna_lembut = clampInt((currentParams.warna_lembut || 0) + 14, -100, 100);
    notes.push('Hangat-Dingin -16', 'Warna Lembut +14');
  }
  if (/(terang|cerah)/.test(text)) {
    sliderDelta.terang = clampInt((currentParams.terang || 0) + 14, -100, 100);
    sliderDelta.area_paling_gelap = clampInt((currentParams.area_paling_gelap || 0) + 16, -100, 100);
    notes.push('Terang +14', 'Area Paling Gelap +16');
  }
  if (/(gelap|redup|malam)/.test(text)) {
    sliderDelta.terang = clampInt((currentParams.terang || 0) - 14, -100, 100);
    sliderDelta.ketegasan = clampInt((currentParams.ketegasan || 0) + 14, -100, 100);
    notes.push('Terang -14', 'Ketegasan +14');
  }
  if (/(tajam|jelas|jernih|hd)/.test(text)) {
    sliderDelta.ketajaman = clampInt((currentParams.ketajaman || 0) + 22, 0, 100);
    notes.push('Ketajaman +22');
  }
  if (/(film|butiran|grain|jadul|analog)/.test(text)) {
    sliderDelta.efek_butiran = clampInt((currentParams.efek_butiran || 0) + 32, 0, 100);
    sliderDelta.ketegasan = clampInt((currentParams.ketegasan || 0) - 8, -100, 100);
    notes.push('Efek Butiran +32');
  }
  if (/(hitam putih|monokrom|bw|b&w)/.test(text)) {
    sliderDelta.kekuatan_warna = -100;
    sliderDelta.ketegasan = clampInt((currentParams.ketegasan || 0) + 16, -100, 100);
    notes.push('Kekuatan Warna -100 (Hitam-Putih)');
  }
  if (/(warna|hidup|pop)/.test(text) && !sliderDelta.warna_lembut) {
    sliderDelta.warna_lembut = clampInt((currentParams.warna_lembut || 0) + 18, -100, 100);
    notes.push('Warna Lembut +18');
  }

  if (notes.length > 0) {
    return {
      reply: `Beres! Sudah disesuaikan: ${notes.join(', ')}. Semua slider ikut tersinkron di panel kanan.`,
      sliderDelta,
      upsertEffects,
      removeTypes,
    };
  }

  sliderDelta.terang = clampInt((currentParams.terang || 0) + 8, -100, 100);
  sliderDelta.warna_lembut = clampInt((currentParams.warna_lembut || 0) + 10, -100, 100);
  return {
    reply: 'Aku rapikan pencahayaan dan warna lembut (+8 Terang, +10 Warna Lembut). Coba juga efek seperti "sinar matahari", "glow lembut", "vignette dramatis", "kabut pagi", "suar lensa", atau "golden hour".',
    sliderDelta,
    upsertEffects,
    removeTypes,
  };
}

function sharpen(imageData, amount) {
  const { width: w, height: h, data } = imageData;
  const src = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const k = i + ch;
        const blur = (src[k - 4] + src[k + 4] + src[k - w * 4] + src[k + w * 4] + src[k] * 4) / 8;
        data[k] = src[k] + (src[k] - blur) * amount;
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Geometri: rotasi + rasio (crop tengah)                              */
/* ------------------------------------------------------------------ */
export const RATIOS = { free: null, '1:1': 1, '4:5': 4 / 5, '9:16': 9 / 16 };

export function geometryCanvas(img, geo, maxDim = 0) {
  let iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  let scale = 1;
  if (maxDim && Math.max(iw, ih) > maxDim) scale = maxDim / Math.max(iw, ih);
  const sw = Math.round(iw * scale), sh = Math.round(ih * scale);
  const rot = ((geo.rotate || 0) % 360 + 360) % 360;
  const swap = rot === 90 || rot === 270;
  const rw = swap ? sh : sw, rh = swap ? sw : sh;

  const rotated = document.createElement('canvas');
  rotated.width = rw; rotated.height = rh;
  const rc = rotated.getContext('2d');
  rc.save();
  rc.translate(rw / 2, rh / 2);
  rc.rotate(rot * Math.PI / 180);
  rc.drawImage(img, -sw / 2, -sh / 2, sw, sh);
  rc.restore();
  rc.setTransform(1, 0, 0, 1, 0, 0);

  const ratio = RATIOS[geo.ratio || 'free'];
  if (!ratio) return rotated;
  let cw = rw, ch = rh;
  if (rw / rh > ratio) cw = Math.round(rh * ratio); else ch = Math.round(rw / ratio);
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  out.getContext('2d').drawImage(rotated, (rw - cw) / 2, (rh - ch) / 2, cw, ch, 0, 0, cw, ch);
  return out;
}

/* ------------------------------------------------------------------ */
/* Mesin Masking Lokal (12 Jenis Masking ala Studio Profesional)       */
/* ------------------------------------------------------------------ */
export const MASK_SLIDERS = [
  { key: 'terang', label: 'Terang', min: -100, max: 100 },
  { key: 'ketegasan', label: 'Ketegasan', min: -100, max: 100 },
  { key: 'area_paling_terang', label: 'Area Paling Terang', min: -100, max: 100 },
  { key: 'area_paling_gelap', label: 'Area Paling Gelap', min: -100, max: 100 },
  { key: 'hangat_dingin', label: 'Hangat-Dingin', min: -100, max: 100 },
  { key: 'kekuatan_warna', label: 'Kekuatan Warna', min: -100, max: 100 },
  { key: 'ketajaman', label: 'Ketajaman', min: 0, max: 100 },
  { key: 'blur', label: 'Blur / Latar Lembut', min: 0, max: 100 },
];

export const MASK_TYPE_LABELS = {
  subject: 'Subjek',
  sky: 'Langit',
  background: 'Latar Belakang',
  landscape: 'Lanskap',
  object: 'Objek',
  brush: 'Brush',
  linear: 'Gradien Linier',
  radial: 'Gradien Radial',
  color_range: 'Rentang Warna',
  luminance_range: 'Rentang Luminans',
  depth_range: 'Rentang Kedalaman',
  people: 'Orang',
};

export function emptyMaskAdjustments() {
  return Object.fromEntries(MASK_SLIDERS.map((s) => [s.key, 0]));
}

export function isMaskAdjustmentActive(adj) {
  return MASK_SLIDERS.some((s) => Number(adj?.[s.key] || 0) !== 0);
}

export function createMask(type = 'brush', seq = 1, sourceCanvas = null) {
  const safeType = MASK_TYPE_LABELS[type] ? type : 'brush';
  const base = {
    id: `mask-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type: safeType,
    name: `${MASK_TYPE_LABELS[safeType]} ${seq}`,
    visible: true,
    invert: false,
    feather: 45,
    adjustments: emptyMaskAdjustments(),
  };

  if (safeType === 'radial') {
    return { ...base, placed: false, feather: 55, x: 0.5, y: 0.5, rx: 30, ry: 22, angle: 0 };
  }
  if (safeType === 'linear') {
    return { ...base, placed: false, feather: 55, x: 0.5, y: 0.5, angle: 90, span: 28 };
  }
  if (safeType === 'brush') {
    return { ...base, feather: 55, strokes: [] };
  }
  if (safeType === 'subject' || safeType === 'background') {
    return { ...base, sensitivity: 55, feather: 22 };
  }
  if (safeType === 'sky') {
    return { ...base, sensitivity: 55, feather: 32 };
  }
  if (safeType === 'landscape') {
    return { ...base, target: 'all', sensitivity: 55, feather: 45 };
  }
  if (safeType === 'object') {
    return { ...base, x: 0.5, y: 0.5, tolerance: 42, radius: 55, feather: 35 };
  }
  if (safeType === 'color_range') {
    const sampled = sourceCanvas ? sampleImageAt(sourceCanvas, 0.5, 0.5) : null;
    return {
      ...base,
      x: 0.5,
      y: 0.5,
      color: sampled ? sampled.color : { r: 210, g: 120, b: 85 },
      tolerance: 38,
      feather: 40,
    };
  }
  if (safeType === 'luminance_range') {
    return { ...base, minLum: 55, maxLum: 100, feather: 35 };
  }
  if (safeType === 'depth_range') {
    return { ...base, minDepth: 0, maxDepth: 48, feather: 45 };
  }
  if (safeType === 'people') {
    return { ...base, part: 'all', sensitivity: 55, feather: 40 };
  }
  return { ...base, strokes: [] };
}

export function normalizeMasksList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && MASK_TYPE_LABELS[m.type])
    .map((m, idx) => {
      const adj = emptyMaskAdjustments();
      for (const s of MASK_SLIDERS) {
        adj[s.key] = clampInt(Number(m.adjustments?.[s.key] || 0), s.min, s.max);
      }
      const item = {
        id: m.id || `mask-restored-${idx}`,
        type: m.type,
        name: String(m.name || `${MASK_TYPE_LABELS[m.type]} ${idx + 1}`),
        visible: m.visible !== false,
        invert: Boolean(m.invert),
        feather: clampInt(Number(m.feather ?? 45), 0, 100),
        refineStrokes: Array.isArray(m.refineStrokes) ? m.refineStrokes : [],
        adjustments: adj,
      };
      if (m.type === 'radial') {
        item.placed = m.placed !== false;
        item.x = clamp01(m.x ?? 0.5);
        item.y = clamp01(m.y ?? 0.5);
        const fallbackR = clampInt(Number(m.radius ?? 32), 4, 100);
        item.rx = clampInt(Number(m.rx ?? fallbackR), 4, 100);
        item.ry = clampInt(Number(m.ry ?? fallbackR), 4, 100);
        item.angle = clampInt(Number(m.angle ?? 0), -180, 360);
      } else if (m.type === 'linear') {
        item.placed = m.placed !== false;
        if (typeof m.angle === 'number' && typeof m.x === 'number' && typeof m.y === 'number') {
          item.x = clamp01(m.x);
          item.y = clamp01(m.y);
          item.angle = ((Math.round(m.angle) % 360) + 360) % 360;
          item.span = clampInt(Number(m.span ?? 28), 2, 100);
        } else {
          // Kompatibilitas format lama { direction, pos, feather }
          const dir = ['top', 'bottom', 'left', 'right'].includes(m.direction) ? m.direction : 'top';
          const pos = clamp01(m.pos ?? 0.48);
          item.x = dir === 'left' || dir === 'right' ? pos : 0.5;
          item.y = dir === 'top' || dir === 'bottom' ? pos : 0.5;
          item.angle = dir === 'top' ? 90 : dir === 'bottom' ? 270 : dir === 'left' ? 0 : 180;
          item.span = clampInt(Math.round(((m.feather ?? 55) / 100) * 55), 4, 100);
        }
      } else if (m.type === 'brush') {
        item.strokes = Array.isArray(m.strokes) ? m.strokes : [];
      } else if (m.type === 'subject' || m.type === 'background' || m.type === 'sky') {
        item.sensitivity = clampInt(Number(m.sensitivity ?? 55), 5, 100);
      } else if (m.type === 'landscape') {
        item.target = ['all', 'vegetation', 'water', 'ground'].includes(m.target) ? m.target : 'all';
        item.sensitivity = clampInt(Number(m.sensitivity ?? 55), 5, 100);
      } else if (m.type === 'object') {
        item.x = clamp01(m.x ?? 0.5);
        item.y = clamp01(m.y ?? 0.5);
        item.tolerance = clampInt(Number(m.tolerance ?? 42), 5, 100);
        item.radius = clampInt(Number(m.radius ?? 55), 15, 100);
      } else if (m.type === 'color_range') {
        item.x = clamp01(m.x ?? 0.5);
        item.y = clamp01(m.y ?? 0.5);
        const c = m.color || {};
        item.color = {
          r: clampInt(Number(c.r ?? 210), 0, 255),
          g: clampInt(Number(c.g ?? 120), 0, 255),
          b: clampInt(Number(c.b ?? 85), 0, 255),
        };
        item.tolerance = clampInt(Number(m.tolerance ?? 38), 5, 100);
      } else if (m.type === 'luminance_range') {
        item.minLum = clampInt(Number(m.minLum ?? 55), 0, 100);
        item.maxLum = clampInt(Number(m.maxLum ?? 100), 0, 100);
      } else if (m.type === 'depth_range') {
        item.minDepth = clampInt(Number(m.minDepth ?? 0), 0, 100);
        item.maxDepth = clampInt(Number(m.maxDepth ?? 48), 0, 100);
      } else if (m.type === 'people') {
        item.part = ['all', 'skin', 'face'].includes(m.part) ? m.part : 'all';
        item.sensitivity = clampInt(Number(m.sensitivity ?? 55), 5, 100);
      }
      return item;
    });
}

/* ---- Helper analisis piksel cepat + cache untuk segmentasi 12 masking ---- */
const analysisCache = new WeakMap();
const maskCanvasCache = new WeakMap();

function smoothstep(edge0, edge1, x) {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function boxBlurFloat(src, w, h, radius) {
  const r = Math.max(1, Math.round(radius));
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  // Pass horizontal
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    let cnt = 0;
    for (let x = 0; x <= Math.min(w - 1, r); x++) {
      sum += src[row + x];
      cnt++;
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / cnt;
      const addX = x + r + 1;
      const remX = x - r;
      if (addX < w) { sum += src[row + addX]; cnt++; }
      if (remX >= 0) { sum -= src[row + remX]; cnt--; }
    }
  }

  // Pass vertikal
  for (let x = 0; x < w; x++) {
    let sum = 0;
    let cnt = 0;
    for (let y = 0; y <= Math.min(h - 1, r); y++) {
      sum += tmp[y * w + x];
      cnt++;
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / cnt;
      const addY = y + r + 1;
      const remY = y - r;
      if (addY < h) { sum += tmp[addY * w + x]; cnt++; }
      if (remY >= 0) { sum -= tmp[remY * w + x]; cnt--; }
    }
  }
  return out;
}

function guidedFilter(guide, src, w, h, radius = 4, eps = 0.008) {
  const n = w * h;
  const meanI = boxBlurFloat(guide, w, h, radius);
  const meanP = boxBlurFloat(src, w, h, radius);
  const ii = new Float32Array(n);
  const ip = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ii[i] = guide[i] * guide[i];
    ip[i] = guide[i] * src[i];
  }
  const corrI = boxBlurFloat(ii, w, h, radius);
  const corrIP = boxBlurFloat(ip, w, h, radius);
  const a = new Float32Array(n);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const varI = Math.max(0, corrI[i] - meanI[i] * meanI[i]);
    const covIP = corrIP[i] - meanI[i] * meanP[i];
    a[i] = covIP / (varI + eps);
    b[i] = meanP[i] - a[i] * meanI[i];
  }
  const meanA = boxBlurFloat(a, w, h, radius);
  const meanB = boxBlurFloat(b, w, h, radius);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = clamp01(meanA[i] * guide[i] + meanB[i]);
  }
  return out;
}

function rgbToOklabFast(r, g, b) {
  // Ruang warna perseptual ringan untuk jarak warna yang akurat
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  const a = (r - g) * 0.85;
  const c = (0.5 * (r + g) - b) * 0.85;
  return [l, a, c];
}

function kMeansColors(samples, k = 6, iters = 4) {
  if (!samples.length) return [[0.5, 0, 0]];
  const centers = [];
  const step = Math.max(1, Math.floor(samples.length / k));
  for (let i = 0; i < k && i * step < samples.length; i++) {
    centers.push([...samples[i * step]]);
  }
  const kk = centers.length;
  for (let it = 0; it < iters; it++) {
    const sum = Array.from({ length: kk }, () => [0, 0, 0, 0]);
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      let best = 0, bestD = 999;
      for (let c = 0; c < kk; c++) {
        const cc = centers[c];
        const d = (s[0] - cc[0]) ** 2 * 0.7 + (s[1] - cc[1]) ** 2 * 1.4 + (s[2] - cc[2]) ** 2 * 1.4;
        if (d < bestD) { bestD = d; best = c; }
      }
      sum[best][0] += s[0];
      sum[best][1] += s[1];
      sum[best][2] += s[2];
      sum[best][3] += 1;
    }
    for (let c = 0; c < kk; c++) {
      if (sum[c][3] > 0) {
        centers[c][0] = sum[c][0] / sum[c][3];
        centers[c][1] = sum[c][1] / sum[c][3];
        centers[c][2] = sum[c][2] / sum[c][3];
      }
    }
  }
  return centers;
}

function computeMinimumBarrierDistance(cL, cA, cB, w, h) {
  const n = w * h;
  const dist = new Float32Array(n).fill(1e6);
  const minL = new Float32Array(n);
  const maxL = new Float32Array(n);
  const minA = new Float32Array(n);
  const maxA = new Float32Array(n);
  const minB = new Float32Array(n);
  const maxB = new Float32Array(n);

  const seed = (idx) => {
    dist[idx] = 0;
    minL[idx] = maxL[idx] = cL[idx];
    minA[idx] = maxA[idx] = cA[idx];
    minB[idx] = maxB[idx] = cB[idx];
  };

  // Seed latar belakang di tepi atas, kiri, kanan, dan sudut bawah (tengah bawah dibiarkan untuk subjek berdiri/potret)
  for (let x = 0; x < w; x++) {
    seed(x);
    if (x < w * 0.2 || x > w * 0.8) seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + (w - 1));
  }

  const relax = (p, q) => {
    if (dist[q] >= 1e5) return;
    const nMinL = cL[p] < minL[q] ? cL[p] : minL[q];
    const nMaxL = cL[p] > maxL[q] ? cL[p] : maxL[q];
    const nMinA = cA[p] < minA[q] ? cA[p] : minA[q];
    const nMaxA = cA[p] > maxA[q] ? cA[p] : maxA[q];
    const nMinB = cB[p] < minB[q] ? cB[p] : minB[q];
    const nMaxB = cB[p] > maxB[q] ? cB[p] : maxB[q];
    const cand = (nMaxL - nMinL) * 0.72 + (nMaxA - nMinA) * 1.35 + (nMaxB - nMinB) * 1.35;
    if (cand + 1e-4 < dist[p]) {
      dist[p] = cand;
      minL[p] = nMinL; maxL[p] = nMaxL;
      minA[p] = nMinA; maxA[p] = nMaxA;
      minB[p] = nMinB; maxB[p] = nMaxB;
    }
  };

  // 3 iterasi raster bolak-balik (TL->BR, BR->TL, TR->BL, BL->TR)
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        relax(p, p - 1);
        relax(p, p - w);
        relax(p, p - w - 1);
      }
    }
    for (let y = h - 2; y >= 1; y--) {
      const row = y * w;
      for (let x = w - 2; x >= 1; x--) {
        const p = row + x;
        relax(p, p + 1);
        relax(p, p + w);
        relax(p, p + w + 1);
      }
    }
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = w - 2; x >= 1; x--) {
        const p = row + x;
        relax(p, p + 1);
        relax(p, p - w);
        relax(p, p - w + 1);
      }
    }
    for (let y = h - 2; y >= 1; y--) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        relax(p, p - 1);
        relax(p, p + w);
        relax(p, p + w - 1);
      }
    }
  }

  // Normalisasi persentil agar kontras subjek-latar selalu bersih
  const sorted = Float32Array.from(dist).sort();
  const pLow = sorted[Math.floor(n * 0.08)];
  const pHigh = Math.max(pLow + 0.08, sorted[Math.floor(n * 0.96)]);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = clamp01((dist[i] - pLow) / (pHigh - pLow));
  }
  return out;
}

function computeGeodesicDistance(cL, cA, cB, lum, w, h, seedMask) {
  const n = w * h;
  const dist = new Float32Array(n).fill(1e6);
  for (let i = 0; i < n; i++) {
    if (seedMask[i]) dist[i] = 0;
  }

  const stepCost = (p, q, diag) => {
    const dl = cL[p] - cL[q];
    const da = cA[p] - cA[q];
    const db = cB[p] - cB[q];
    const dLum = Math.abs(lum[p] - lum[q]);
    const colorDiff = Math.sqrt(dl * dl * 0.8 + da * da * 1.55 + db * db * 1.55);
    return (0.0022 + colorDiff * 1.75 + dLum * 0.45) * (diag ? 1.414 : 1);
  };

  const relax = (p, q, diag) => {
    if (dist[q] >= 1e5) return;
    const cand = dist[q] + stepCost(p, q, diag);
    if (cand + 1e-5 < dist[p]) dist[p] = cand;
  };

  for (let pass = 0; pass < 4; pass++) {
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        relax(p, p - 1, false);
        relax(p, p - w, false);
        relax(p, p - w - 1, true);
        relax(p, p - w + 1, true);
      }
    }
    for (let y = h - 2; y >= 1; y--) {
      const row = y * w;
      for (let x = w - 2; x >= 1; x--) {
        const p = row + x;
        relax(p, p + 1, false);
        relax(p, p + w, false);
        relax(p, p + w + 1, true);
        relax(p, p + w - 1, true);
      }
    }
  }
  return dist;
}

function computeCleanSubjectMask(buf, sensitivity, feather, invertToBg = false) {
  const { sw, sh, lum, subjectScore, focusX = 0.5, focusY = 0.58 } = buf;
  const n = sw * sh;
  const thresh = 0.66 - ((sensitivity ?? 55) / 100) * 0.38;

  // 1. Ambil kandidat biner awal
  const bin = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (subjectScore[i] >= thresh) bin[i] = 1;
  }

  // 2. Simpan HANYA 1 komponen subjek utama yang paling fokus ke tengah (hapus orang/objek samping & latar liar)
  const labels = new Int32Array(n);
  const queue = new Int32Array(n);
  const compSizes = [0];
  const compScores = [0];
  let curLabel = 0;

  for (let i = 0; i < n; i++) {
    if (!bin[i] || labels[i]) continue;
    curLabel++;
    let head = 0, tail = 0;
    labels[i] = curLabel;
    queue[tail++] = i;
    let cnt = 0;
    let centerAcc = 0;
    let touchesCenter = 0;

    while (head < tail) {
      const idx = queue[head++];
      cnt++;
      const x = idx % sw;
      const y = (idx - x) / sw;
      const dx = (x / sw - focusX) / 0.30;
      const dy = (y / sh - focusY) / 0.38;
      const wCenter = Math.exp(-0.9 * (dx * dx + dy * dy));
      centerAcc += wCenter;
      if (Math.hypot(x / sw - focusX, y / sh - focusY) < 0.14) touchesCenter = 1;

      if (x > 0 && bin[idx - 1] && !labels[idx - 1]) { labels[idx - 1] = curLabel; queue[tail++] = idx - 1; }
      if (x + 1 < sw && bin[idx + 1] && !labels[idx + 1]) { labels[idx + 1] = curLabel; queue[tail++] = idx + 1; }
      if (y > 0 && bin[idx - sw] && !labels[idx - sw]) { labels[idx - sw] = curLabel; queue[tail++] = idx - sw; }
      if (y + 1 < sh && bin[idx + sw] && !labels[idx + sw]) { labels[idx + sw] = curLabel; queue[tail++] = idx + sw; }
    }
    compSizes.push(cnt);
    const avgCenter = centerAcc / Math.max(1, cnt);
    compScores.push(Math.sqrt(cnt) * (0.2 + avgCenter * avgCenter * 2.4) * (touchesCenter ? 1.8 : 0.65));
  }

  let bestLabel = 0;
  let bestScore = 0;
  for (let lb = 1; lb <= curLabel; lb++) {
    if (compScores[lb] > bestScore) {
      bestScore = compScores[lb];
      bestLabel = lb;
    }
  }

  const cleaned = new Uint8Array(n);
  if (bestLabel > 0) {
    for (let i = 0; i < n; i++) {
      if (labels[i] === bestLabel) cleaned[i] = 1;
    }
  }

  // 3. Tutup lubang kecil di dalam tubuh/objek subjek (flood-fill latar dari tepi gambar)
  const bgReach = new Uint8Array(n);
  let head = 0, tail = 0;
  const pushBg = (idx) => {
    if (!cleaned[idx] && !bgReach[idx]) {
      bgReach[idx] = 1;
      queue[tail++] = idx;
    }
  };
  for (let x = 0; x < sw; x++) { pushBg(x); pushBg((sh - 1) * sw + x); }
  for (let y = 0; y < sh; y++) { pushBg(y * sw); pushBg(y * sw + (sw - 1)); }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % sw;
    const y = (idx - x) / sw;
    if (x > 0) pushBg(idx - 1);
    if (x + 1 < sw) pushBg(idx + 1);
    if (y > 0) pushBg(idx - sw);
    if (y + 1 < sh) pushBg(idx + sw);
  }

  const solid = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    solid[i] = bgReach[i] ? 0 : 1;
  }

  // 4. Rapatkan tepi ke kontur asli foto menggunakan Guided Filter
  const fNorm = clamp01((feather ?? 22) / 100);
  const gfRadius = Math.max(2, Math.round(2 + fNorm * 4));
  const gfEps = 0.004 + fNorm * 0.025;
  const guided = guidedFilter(lum, solid, sw, sh, gfRadius, gfEps);

  // Pertegas transisi agar potongan subjek/background rapi dan tidak berkabut
  const edgeHalf = 0.09 + fNorm * 0.25;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = smoothstep(0.5 - edgeHalf, 0.5 + edgeHalf, guided[i]);
    out[i] = invertToBg ? 1 - a : a;
  }
  return out;
}

function getAnalysisBuffer(sourceCanvas) {
  if (!sourceCanvas || !sourceCanvas.width || !sourceCanvas.height) return null;
  const cached = analysisCache.get(sourceCanvas);
  if (cached) return cached;

  const maxSide = 196;
  const scale = Math.min(1, maxSide / Math.max(sourceCanvas.width, sourceCanvas.height));
  const sw = Math.max(16, Math.round(sourceCanvas.width * scale));
  const sh = Math.max(16, Math.round(sourceCanvas.height * scale));

  const mini = document.createElement('canvas');
  mini.width = sw;
  mini.height = sh;
  const mctx = mini.getContext('2d', { willReadFrequently: true });
  mctx.drawImage(sourceCanvas, 0, 0, sw, sh);
  const data = mctx.getImageData(0, 0, sw, sh).data;
  const n = sw * sh;

  const lum = new Float32Array(n);
  const sat = new Float32Array(n);
  const cL = new Float32Array(n);
  const cA = new Float32Array(n);
  const cB = new Float32Array(n);
  const skinPrior = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const R = data[o], G = data[o + 1], B = data[o + 2];
    const r = R / 255, g = G / 255, b = B / 255;
    lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    sat[i] = mx <= 0.001 ? 0 : (mx - mn) / mx;
    const [ll, aa, bb] = rgbToOklabFast(r, g, b);
    cL[i] = ll; cA[i] = aa; cB[i] = bb;

    const Y = 0.299 * R + 0.587 * G + 0.114 * B;
    const Cb = 128 - 0.168736 * R - 0.331264 * G + 0.5 * B;
    const Cr = 128 + 0.5 * R - 0.418688 * G - 0.081312 * B;
    if (Y > 36 && Cb >= 77 && Cb <= 127 && Cr >= 133 && Cr <= 174 && R > 62 && R > G && R > B) {
      skinPrior[i] = 1;
    }
  }

  // Energi tepi & ketajaman fokus lokal (membedakan subjek tajam di tengah vs latar blur)
  const grad = new Float32Array(n);
  const sharp = new Float32Array(n);
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const i = y * sw + x;
      const gx = lum[i + 1] - lum[i - 1];
      const gy = lum[i + sw] - lum[i - sw];
      grad[i] = Math.min(1, Math.hypot(gx, gy) * 3.2);
      const lap = Math.abs(4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - sw] - lum[i + sw]);
      sharp[i] = Math.min(1, lap * 4.5 + grad[i] * 0.5);
    }
  }
  const smoothGrad = boxBlurFloat(grad, sw, sh, Math.max(2, Math.round(Math.min(sw, sh) * 0.03)));
  const focusMap = boxBlurFloat(sharp, sw, sh, Math.max(3, Math.round(Math.min(sw, sh) * 0.045)));
  let fMax = 0.05;
  for (let i = 0; i < n; i++) if (focusMap[i] > fMax) fMax = focusMap[i];
  for (let i = 0; i < n; i++) focusMap[i] = clamp01(focusMap[i] / fMax);

  // 1. Minimum Barrier Distance (MBD) dari tepi luar
  const mbd = computeMinimumBarrierDistance(cL, cA, cB, sw, sh);
  const skinSmooth = boxBlurFloat(skinPrior, sw, sh, Math.max(2, Math.round(Math.min(sw, sh) * 0.02)));

  // 2. Temukan titik pusat subjek di zona tengah (memprioritaskan subjek tajam + tengah)
  let sumWX = 0, sumWY = 0, sumW = 0;
  for (let y = Math.floor(sh * 0.26); y < Math.floor(sh * 0.84); y++) {
    const yn = y / sh;
    for (let x = Math.floor(sw * 0.28); x < Math.floor(sw * 0.72); x++) {
      const xn = x / sw;
      const i = y * sw + x;
      const dC = Math.hypot((xn - 0.5) / 0.22, (yn - 0.58) / 0.28);
      const cBias = Math.exp(-0.8 * dC * dC);
      const w = cBias * (0.25 + focusMap[i] * 0.45 + mbd[i] * 0.20 + skinSmooth[i] * 0.30);
      sumWX += xn * w;
      sumWY += yn * w;
      sumW += w;
    }
  }
  const focusX = sumW > 0 ? Math.max(0.38, Math.min(0.62, sumWX / sumW)) : 0.5;
  const focusY = sumW > 0 ? Math.max(0.40, Math.min(0.70, sumWY / sumW)) : 0.58;

  // 3. Dual-Seed Competing Geodesic Distance: Pusat Subjek vs Tepi Latar Belakang
  const bgSeedMask = new Uint8Array(n);
  const fgSeedMask = new Uint8Array(n);
  const topStrip = Math.max(2, Math.round(sh * 0.07));
  const sideStrip = Math.max(2, Math.round(sw * 0.05));
  for (let y = 0; y < sh; y++) {
    const yn = y / sh;
    for (let x = 0; x < sw; x++) {
      const xn = x / sw;
      const i = y * sw + x;
      if (y < topStrip || x < sideStrip || x >= sw - sideStrip || (y >= sh - 2 && (xn < 0.14 || xn > 0.86))) {
        bgSeedMask[i] = 1;
      }
      const dCore = Math.hypot((xn - focusX) / 0.09, (yn - focusY) / 0.12);
      if (dCore <= 1) {
        fgSeedMask[i] = 1;
      }
    }
  }
  const distBg = computeGeodesicDistance(cL, cA, cB, lum, sw, sh, bgSeedMask);
  const distFg = computeGeodesicDistance(cL, cA, cB, lum, sw, sh, fgSeedMask);

  const geoProb = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    geoProb[i] = clamp01(distBg[i] / (distBg[i] + distFg[i] * 1.32 + 1e-4));
  }

  // 4. Klaster warna Foreground (HANYA dari subjek tengah) vs Background (dari tepi atas/kiri/kanan)
  const bgSamples = [];
  const fgSamples = [];
  const stride = Math.max(1, Math.floor(n / 2200));
  for (let i = 0; i < n; i += stride) {
    const x = i % sw;
    const y = (i - x) / sw;
    const xn = x / sw;
    const yn = y / sh;
    if (yn < 0.14 || xn < 0.10 || xn > 0.90) {
      bgSamples.push([cL[i], cA[i], cB[i]]);
    } else if (geoProb[i] > 0.56 && Math.hypot((xn - focusX) / 0.24, (yn - focusY) / 0.34) <= 1) {
      fgSamples.push([cL[i], cA[i], cB[i]]);
    }
  }
  const bgClusters = kMeansColors(bgSamples, 7, 4);
  const fgClusters = fgSamples.length >= 10 ? kMeansColors(fgSamples, 5, 4) : null;

  const refined = new Float32Array(n);
  for (let y = 0; y < sh; y++) {
    const yn = y / sh;
    for (let x = 0; x < sw; x++) {
      const xn = x / sw;
      const i = y * sw + x;

      let dBg = 99;
      for (let c = 0; c < bgClusters.length; c++) {
        const bc = bgClusters[c];
        const d = Math.sqrt((cL[i] - bc[0]) ** 2 * 0.7 + (cA[i] - bc[1]) ** 2 * 1.45 + (cB[i] - bc[2]) ** 2 * 1.45);
        if (d < dBg) dBg = d;
      }

      let colorProb = clamp01(dBg * 2.2);
      if (fgClusters) {
        let dFg = 99;
        for (let c = 0; c < fgClusters.length; c++) {
          const fc = fgClusters[c];
          const d = Math.sqrt((cL[i] - fc[0]) ** 2 * 0.7 + (cA[i] - fc[1]) ** 2 * 1.45 + (cB[i] - fc[2]) ** 2 * 1.45);
          if (d < dFg) dFg = d;
        }
        colorProb = dBg / (dFg + dBg + 1e-4);
      }

      // Amplop spasial terfokus ke subjek tengah-bawah (menekan pilar atas & keramaian pinggir)
      const dx = (xn - focusX) / 0.33;
      const dy = yn < focusY ? (yn - focusY) / 0.33 : (yn - focusY) / 0.62;
      const centerEnv = Math.exp(-0.82 * (dx * dx + dy * dy));
      const edgeDamp = smoothstep(0.03, 0.14, yn) * smoothstep(0.02, 0.12, xn) * smoothstep(0.02, 0.12, 1 - xn);

      const baseFg = geoProb[i] * 0.46 + colorProb * 0.28 + focusMap[i] * 0.14 + mbd[i] * 0.12;
      refined[i] = clamp01(baseFg * (0.18 + 0.82 * centerEnv) * (0.25 + 0.75 * edgeDamp));
    }
  }

  // 5. Edge-preserving Guided Filter & normalisasi rentang skor subjek
  const subjectScore = guidedFilter(lum, refined, sw, sh, 4, 0.006);
  let sMin = 1, sMax = 0;
  for (let i = 0; i < n; i++) {
    if (subjectScore[i] < sMin) sMin = subjectScore[i];
    if (subjectScore[i] > sMax) sMax = subjectScore[i];
  }
  const sSpan = Math.max(0.08, sMax - sMin);
  for (let i = 0; i < n; i++) {
    subjectScore[i] = clamp01((subjectScore[i] - sMin) / sSpan);
  }

  // Peta kedalaman relatif (0 = dekat/tajam, 1 = jauh/blur)
  const rawDepth = new Float32Array(n);
  for (let y = 0; y < sh; y++) {
    const verticalFar = 1 - (y / sh);
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      const blurCue = 1 - focusMap[i];
      const bgCue = 1 - subjectScore[i];
      rawDepth[i] = blurCue * 0.36 + verticalFar * 0.30 + bgCue * 0.34;
    }
  }
  const depth = guidedFilter(lum, boxBlurFloat(rawDepth, sw, sh, 3), sw, sh, 4, 0.015);
  let dMin = 1, dMax = 0;
  for (let i = 0; i < n; i++) {
    if (depth[i] < dMin) dMin = depth[i];
    if (depth[i] > dMax) dMax = depth[i];
  }
  const dSpan = Math.max(0.05, dMax - dMin);
  for (let i = 0; i < n; i++) {
    depth[i] = clamp01((depth[i] - dMin) / dSpan);
  }

  const buf = { sw, sh, data, lum, sat, grad, smoothGrad, subjectScore, depth, focusX, focusY };
  analysisCache.set(sourceCanvas, buf);
  return buf;
}

export function sampleImageAt(sourceCanvas, nx, ny) {
  const buf = getAnalysisBuffer(sourceCanvas);
  if (!buf) {
    return { color: { r: 210, g: 120, b: 85 }, lum: 50, depth: 50 };
  }
  const { sw, sh, data, lum, depth } = buf;
  const cx = clampInt(Math.round(clamp01(nx) * (sw - 1)), 0, sw - 1);
  const cy = clampInt(Math.round(clamp01(ny) * (sh - 1)), 0, sh - 1);
  let r = 0, g = 0, b = 0, l = 0, dp = 0, cnt = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const x = clampInt(cx + dx, 0, sw - 1);
      const y = clampInt(cy + dy, 0, sh - 1);
      const i = y * sw + x;
      const o = i * 4;
      r += data[o];
      g += data[o + 1];
      b += data[o + 2];
      l += lum[i];
      dp += depth[i];
      cnt++;
    }
  }
  return {
    color: { r: Math.round(r / cnt), g: Math.round(g / cnt), b: Math.round(b / cnt) },
    lum: clampInt(Math.round((l / cnt) * 100), 0, 100),
    depth: clampInt(Math.round((dp / cnt) * 100), 0, 100),
  };
}

function computeSkyScore(buf, sensitivity) {
  const { sw, sh, data, lum, sat, smoothGrad } = buf;
  const n = sw * sh;

  // Ambil warna kandidat langit dari baris teratas
  const topSeeds = [];
  const stepX = Math.max(1, Math.floor(sw / 12));
  for (let x = 0; x < sw; x += stepX) {
    const o = x * 4;
    topSeeds.push([data[o] / 255, data[o + 1] / 255, data[o + 2] / 255]);
  }

  const raw = new Float32Array(n);
  for (let y = 0; y < sh; y++) {
    const yn = y / sh;
    const posWeight = clamp01(1.15 - yn * 1.12);
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      const o = i * 4;
      const r = data[o] / 255;
      const g = data[o + 1] / 255;
      const b = data[o + 2] / 255;

      let minD = 99;
      for (let k = 0; k < topSeeds.length; k++) {
        const s = topSeeds[k];
        const d = Math.hypot(r - s[0], g - s[1], b - s[2]);
        if (d < minD) minD = d;
      }
      const simTop = clamp01(1 - minD * 2.0);
      const blueSky = b >= r * 0.94 && lum[i] > 0.22 ? 1 : 0;
      const brightSky = lum[i] > 0.54 && sat[i] < 0.28 ? 0.9 : 0;
      const sunsetSky = yn < 0.58 && r > b && lum[i] > 0.42 ? 0.8 : 0;
      const hueBonus = Math.max(blueSky, brightSky, sunsetSky);
      const smoothBonus = clamp01(1 - smoothGrad[i] * 2.4);

      raw[i] = simTop * 0.46 + posWeight * 0.26 + hueBonus * 0.16 + smoothBonus * 0.12;
    }
  }

  // Flood-fill terhubung dari tepi atas agar tidak bocor ke bawah objek/gedung
  const thresh = 0.72 - (sensitivity / 100) * 0.36;
  const visited = new Uint8Array(n);
  const connected = new Float32Array(n);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;

  for (let x = 0; x < sw; x++) {
    if (raw[x] >= thresh * 0.85) {
      visited[x] = 1;
      connected[x] = 1;
      queue[tail++] = x;
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % sw;
    const y = (idx - x) / sw;
    if (y > sh * 0.84) continue;

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < sw ? idx + 1 : -1,
      y > 0 ? idx - sw : -1,
      y + 1 < sh ? idx + sw : -1,
    ];
    for (let k = 0; k < 4; k++) {
      const ni = neighbors[k];
      if (ni < 0 || visited[ni]) continue;
      if (raw[ni] >= thresh) {
        visited[ni] = 1;
        connected[ni] = clamp01((raw[ni] - thresh * 0.8) / Math.max(0.08, 1 - thresh * 0.8));
        queue[tail++] = ni;
      }
    }
  }
  return connected;
}

function computeObjectMask(buf, mask) {
  const { sw, sh, data } = buf;
  const n = sw * sh;
  const sx = clampInt(Math.round(clamp01(mask.x ?? 0.5) * (sw - 1)), 0, sw - 1);
  const sy = clampInt(Math.round(clamp01(mask.y ?? 0.5) * (sh - 1)), 0, sh - 1);

  // Rata-rata warna di titik objek
  let sr = 0, sg = 0, sb = 0, cnt = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const x = clampInt(sx + dx, 0, sw - 1);
      const y = clampInt(sy + dy, 0, sh - 1);
      const o = (y * sw + x) * 4;
      sr += data[o]; sg += data[o + 1]; sb += data[o + 2];
      cnt++;
    }
  }
  sr /= cnt * 255;
  sg /= cnt * 255;
  sb /= cnt * 255;

  const tol = 0.08 + ((mask.tolerance ?? 42) / 100) * 0.42;
  const maxR = Math.max(10, ((mask.radius ?? 55) / 100) * Math.hypot(sw, sh) * 0.65);

  const visited = new Uint8Array(n);
  const out = new Float32Array(n);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;
  const startIdx = sy * sw + sx;
  visited[startIdx] = 1;
  out[startIdx] = 1;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % sw;
    const y = (idx - x) / sw;
    const po = idx * 4;
    const pr = data[po] / 255;
    const pg = data[po + 1] / 255;
    const pb = data[po + 2] / 255;

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < sw ? idx + 1 : -1,
      y > 0 ? idx - sw : -1,
      y + 1 < sh ? idx + sw : -1,
    ];
    for (let k = 0; k < 4; k++) {
      const ni = neighbors[k];
      if (ni < 0 || visited[ni]) continue;
      const nx = ni % sw;
      const ny = (ni - nx) / sw;
      if (Math.hypot(nx - sx, ny - sy) > maxR) continue;
      const o = ni * 4;
      const r = data[o] / 255;
      const g = data[o + 1] / 255;
      const b = data[o + 2] / 255;
      const dSeed = Math.sqrt((r - sr) ** 2 * 0.30 + (g - sg) ** 2 * 0.59 + (b - sb) ** 2 * 0.11);
      const dStep = Math.sqrt((r - pr) ** 2 * 0.30 + (g - pg) ** 2 * 0.59 + (b - pb) ** 2 * 0.11);
      if (dSeed <= tol || (dStep <= tol * 0.35 && dSeed <= tol * 1.45)) {
        visited[ni] = 1;
        out[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }
  return out;
}

function computePeopleMask(buf, mask) {
  const { sw, sh, data, subjectScore } = buf;
  const n = sw * sh;
  const skin = new Float32Array(n);
  let skinCount = 0;
  let sumX = 0, sumY = 0;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      const o = i * 4;
      const R = data[o], G = data[o + 1], B = data[o + 2];
      // Deteksi warna kulit lintas tone menggunakan YCbCr + RGB
      const Y = 0.299 * R + 0.587 * G + 0.114 * B;
      const Cb = 128 - 0.168736 * R - 0.331264 * G + 0.5 * B;
      const Cr = 128 + 0.5 * R - 0.418688 * G - 0.081312 * B;
      const inYCbCr = Y > 32 && Cb >= 76 && Cb <= 128 && Cr >= 132 && Cr <= 176;
      const inRgb = R > 58 && G > 28 && B > 14 && R > G && R > B && (R - Math.min(G, B)) > 12;
      if (inYCbCr && inRgb) {
        const crScore = 1 - Math.abs(Cr - 150) / 28;
        const cbScore = 1 - Math.abs(Cb - 104) / 28;
        const sc = clamp01(0.45 + 0.55 * Math.min(crScore, cbScore));
        skin[i] = sc;
        skinCount += sc;
        sumX += x * sc;
        sumY += y * sc;
      }
    }
  }

  const smoothSkin = boxBlurFloat(skin, sw, sh, Math.max(2, Math.round(Math.min(sw, sh) * 0.02)));
  const part = mask.part || 'all';
  const sens = mask.sensitivity ?? 55;
  const thresh = 0.56 - (sens / 100) * 0.34;

  if (part === 'skin') {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = smoothstep(thresh - 0.12, thresh + 0.12, smoothSkin[i]);
    return out;
  }

  const cx = skinCount > 8 ? (sumX / skinCount) / sw : 0.5;
  const cy = skinCount > 8 ? (sumY / skinCount) / sh : 0.34;

  if (part === 'face') {
    const out = new Float32Array(n);
    for (let y = 0; y < sh; y++) {
      const yn = y / sh;
      for (let x = 0; x < sw; x++) {
        const i = y * sw + x;
        const d = Math.hypot((x / sw - cx) / 0.24, (yn - cy) / 0.24);
        const headPrior = Math.exp(-0.9 * d * d);
        out[i] = smoothstep(thresh - 0.12, thresh + 0.12, smoothSkin[i] * 0.72 + headPrior * smoothSkin[i] * 0.55);
      }
    }
    return out;
  }

  // Seluruh Orang: gabungkan kulit + siluet tubuh/pakaian di bawah kepala
  const out = new Float32Array(n);
  const hasSkin = skinCount > n * 0.006;
  for (let y = 0; y < sh; y++) {
    const yn = y / sh;
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      const xn = x / sw;
      const torsoPrior = hasSkin
        ? Math.exp(-(((xn - cx) / 0.32) ** 2 + ((yn - Math.min(0.82, cy + 0.28)) / 0.42) ** 2))
        : 0;
      const combined = hasSkin
        ? Math.max(smoothSkin[i] * 1.15, subjectScore[i] * (0.45 + torsoPrior * 0.75))
        : subjectScore[i];
      out[i] = smoothstep(thresh - 0.12, thresh + 0.12, combined);
    }
  }
  return out;
}

function alphaGridToCanvas(grid, sw, sh, w, h, feather) {
  const mini = document.createElement('canvas');
  mini.width = sw;
  mini.height = sh;
  const mctx = mini.getContext('2d');
  const img = mctx.createImageData(sw, sh);
  const d = img.data;
  for (let i = 0; i < sw * sh; i++) {
    const o = i * 4;
    d[o] = 255;
    d[o + 1] = 255;
    d[o + 2] = 255;
    d[o + 3] = Math.round(clamp01(grid[i]) * 255);
  }
  mctx.putImageData(img, 0, 0);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  const blurPx = ((feather ?? 45) / 100) * Math.min(w, h) * 0.012;
  if (blurPx > 0.6) octx.filter = `blur(${blurPx.toFixed(1)}px)`;
  octx.drawImage(mini, 0, 0, w, h);
  octx.filter = 'none';
  return out;
}

function drawBrushStrokes(mctx, strokes, w, h) {
  if (!Array.isArray(strokes) || !strokes.length) return;
  const minSide = Math.min(w, h);
  for (const st of strokes) {
    const pts = st.points || [];
    if (!pts.length) continue;
    const radiusPx = Math.max(5, (st.size ?? 0.08) * minSide * 0.5);
    const featherRatio = clamp01(st.feather ?? 0.45);
    const blurPx = radiusPx * featherRatio * 0.55;

    mctx.save();
    mctx.globalCompositeOperation = st.mode === 'erase' ? 'destination-out' : 'source-over';
    mctx.lineCap = 'round';
    mctx.lineJoin = 'round';
    mctx.strokeStyle = '#ffffff';
    mctx.fillStyle = '#ffffff';
    mctx.lineWidth = radiusPx * 2;
    if (blurPx > 0.5) {
      mctx.shadowColor = '#ffffff';
      mctx.shadowBlur = blurPx;
    }

    if (pts.length === 1) {
      mctx.beginPath();
      mctx.arc(pts[0][0] * w, pts[0][1] * h, radiusPx, 0, Math.PI * 2);
      mctx.fill();
    } else {
      mctx.beginPath();
      mctx.moveTo(pts[0][0] * w, pts[0][1] * h);
      for (let i = 1; i < pts.length; i++) {
        mctx.lineTo(pts[i][0] * w, pts[i][1] * h);
      }
      mctx.stroke();
    }
    mctx.restore();
  }
}

function getMaskShapeSignature(mask, w, h) {
  return JSON.stringify({
    w,
    h,
    t: mask.type,
    pl: mask.placed !== false,
    inv: Boolean(mask.invert),
    f: mask.feather ?? 45,
    sens: mask.sensitivity,
    tgt: mask.target,
    part: mask.part,
    x: mask.x,
    y: mask.y,
    r: mask.radius,
    rx: mask.rx,
    ry: mask.ry,
    ang: mask.angle,
    sp: mask.span,
    tol: mask.tolerance,
    col: mask.color,
    minL: mask.minLum,
    maxL: mask.maxLum,
    minD: mask.minDepth,
    maxD: mask.maxDepth,
    sLen: mask.strokes?.length || 0,
    sLast: mask.strokes?.length ? mask.strokes[mask.strokes.length - 1].points?.length : 0,
    rLen: mask.refineStrokes?.length || 0,
    rLast: mask.refineStrokes?.length ? mask.refineStrokes[mask.refineStrokes.length - 1].points?.length : 0,
  });
}

export function buildMaskAlphaCanvas(mask, w, h, sourceCanvas = null) {
  const sig = getMaskShapeSignature(mask, w, h);
  const cacheOwner = sourceCanvas || mask;
  let bucket = maskCanvasCache.get(cacheOwner);
  if (bucket && bucket.has(sig)) {
    return bucket.get(sig);
  }

  const mc = document.createElement('canvas');
  mc.width = w;
  mc.height = h;
  const mctx = mc.getContext('2d');

  if (mask.type === 'radial') {
    if (mask.placed !== false) {
      const cx = clamp01(mask.x ?? 0.5) * w;
      const cy = clamp01(mask.y ?? 0.5) * h;
      const radX = Math.max(8, ((mask.rx ?? mask.radius ?? 30) / 100) * w);
      const radY = Math.max(8, ((mask.ry ?? mask.radius ?? 22) / 100) * h);
      const angleRad = ((mask.angle ?? 0) * Math.PI) / 180;
      const soft = clamp01((mask.feather ?? 55) / 100);
      const innerR = Math.max(0, 1 - soft * 0.94);

      mctx.save();
      mctx.translate(cx, cy);
      mctx.rotate(angleRad);
      mctx.scale(radX, radY);
      const g = mctx.createRadialGradient(0, 0, innerR, 0, 0, 1);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = g;
      mctx.fillRect(-1.2, -1.2, 2.4, 2.4);
      mctx.restore();
    }
  } else if (mask.type === 'linear') {
    if (mask.placed !== false) {
      const cx = clamp01(mask.x ?? 0.5) * w;
      const cy = clamp01(mask.y ?? 0.5) * h;
      const rad = ((mask.angle ?? 90) * Math.PI) / 180;
      const ux = Math.cos(rad);
      const uy = Math.sin(rad);
      const halfLen = Math.max(4, ((mask.span ?? 28) / 100) * Math.min(w, h) * 0.75);
      const x0 = cx - ux * halfLen;
      const y0 = cy - uy * halfLen;
      const x1 = cx + ux * halfLen;
      const y1 = cy + uy * halfLen;
      const g = mctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = g;
      mctx.fillRect(0, 0, w, h);
    }
  } else if (mask.type === 'brush') {
    drawBrushStrokes(mctx, mask.strokes, w, h);
  } else {
    const buf = getAnalysisBuffer(sourceCanvas);
    if (buf) {
      const { sw, sh, data, lum, sat, smoothGrad, subjectScore, depth } = buf;
      const n = sw * sh;
      let grid = new Float32Array(n);

      if (mask.type === 'subject' || mask.type === 'background') {
        grid = computeCleanSubjectMask(buf, mask.sensitivity ?? 55, mask.feather ?? 22, mask.type === 'background');
      } else if (mask.type === 'sky') {
        const rawSky = computeSkyScore(buf, mask.sensitivity ?? 55);
        grid = guidedFilter(lum, rawSky, sw, sh, 3, 0.008);
      } else if (mask.type === 'landscape') {
        const target = mask.target || 'all';
        const sens = mask.sensitivity ?? 55;
        const sky = target === 'all' ? computeSkyScore(buf, 50) : null;
        for (let y = 0; y < sh; y++) {
          const yn = y / sh;
          for (let x = 0; x < sw; x++) {
            const i = y * sw + x;
            const o = i * 4;
            const r = data[o] / 255;
            const g = data[o + 1] / 255;
            const b = data[o + 2] / 255;
            const isVeg = g > r * 0.88 && g > b * 1.04 && sat[i] > 0.11 && lum[i] > 0.06 && lum[i] < 0.88
              ? clamp01((g - Math.max(r * 0.85, b)) * 3.8 + sat[i] * 0.6) : 0;
            const isWater = yn > 0.2 && (b >= r * 0.94 || (g > r * 1.02 && b > r * 0.96)) && smoothGrad[i] < 0.38
              ? clamp01(0.45 + (b - r) * 2.4 + (1 - smoothGrad[i] * 2) * 0.35) : 0;
            const isGround = yn > 0.34 && r >= b * 0.92 && lum[i] < 0.86
              ? clamp01(0.35 + (yn - 0.34) * 1.1 + (r - b) * 1.2) : 0;

            if (target === 'vegetation') grid[i] = isVeg;
            else if (target === 'water') grid[i] = isWater;
            else if (target === 'ground') grid[i] = isGround;
            else grid[i] = clamp01(Math.max(isVeg, isWater, isGround, (1 - (sky ? sky[i] : 0)) * smoothstep(0.24, 0.56, yn)));
          }
        }
        grid = boxBlurFloat(grid, sw, sh, 2);
        const thresh = 0.64 - (sens / 100) * 0.42;
        const band = 0.08 + ((mask.feather ?? 45) / 100) * 0.18;
        for (let i = 0; i < n; i++) grid[i] = smoothstep(thresh - band, thresh + band, grid[i]);
      } else if (mask.type === 'object') {
        const obj = computeObjectMask(buf, mask);
        grid = boxBlurFloat(obj, sw, sh, Math.max(1, Math.round(1 + ((mask.feather ?? 35) / 100) * 2.5)));
      } else if (mask.type === 'color_range') {
        const col = mask.color || { r: 210, g: 120, b: 85 };
        const tr = col.r / 255;
        const tg = col.g / 255;
        const tb = col.b / 255;
        const tLum = 0.2126 * tr + 0.7152 * tg + 0.0722 * tb;
        const tol = 0.06 + ((mask.tolerance ?? 38) / 100) * 0.52;
        const soft = 0.03 + ((mask.feather ?? 40) / 100) * 0.20;
        for (let i = 0; i < n; i++) {
          const o = i * 4;
          const r = data[o] / 255;
          const g = data[o + 1] / 255;
          const b = data[o + 2] / 255;
          // Jarak warna dengan bobot krominans lebih kuat agar tahan bayangan/terang
          const dRgb = Math.sqrt((r - tr) ** 2 * 0.30 + (g - tg) ** 2 * 0.59 + (b - tb) ** 2 * 0.11);
          const dChroma = Math.hypot((r - lum[i]) - (tr - tLum), (g - lum[i]) - (tg - tLum), (b - lum[i]) - (tb - tLum));
          const dist = dRgb * 0.58 + dChroma * 0.42;
          grid[i] = 1 - smoothstep(tol - soft, tol + soft, dist);
        }
        grid = boxBlurFloat(grid, sw, sh, 1);
      } else if (mask.type === 'luminance_range') {
        const lo = Math.min(mask.minLum ?? 55, mask.maxLum ?? 100) / 100;
        const hi = Math.max(mask.minLum ?? 55, mask.maxLum ?? 100) / 100;
        const soft = 0.02 + ((mask.feather ?? 35) / 100) * 0.22;
        for (let i = 0; i < n; i++) {
          const l = lum[i];
          const up = lo <= 0.005 ? 1 : smoothstep(lo - soft, lo + soft, l);
          const dn = hi >= 0.995 ? 1 : 1 - smoothstep(hi - soft, hi + soft, l);
          grid[i] = up * dn;
        }
      } else if (mask.type === 'depth_range') {
        const lo = Math.min(mask.minDepth ?? 0, mask.maxDepth ?? 48) / 100;
        const hi = Math.max(mask.minDepth ?? 0, mask.maxDepth ?? 48) / 100;
        const soft = 0.03 + ((mask.feather ?? 45) / 100) * 0.24;
        for (let i = 0; i < n; i++) {
          const dp = depth[i];
          const up = lo <= 0.005 ? 1 : smoothstep(lo - soft, lo + soft, dp);
          const dn = hi >= 0.995 ? 1 : 1 - smoothstep(hi - soft, hi + soft, dp);
          grid[i] = up * dn;
        }
      } else if (mask.type === 'people') {
        const ppl = computePeopleMask(buf, mask);
        grid = boxBlurFloat(ppl, sw, sh, Math.max(1, Math.round(1 + ((mask.feather ?? 40) / 100) * 2.5)));
      }

      const edgeBlur = (mask.type === 'subject' || mask.type === 'background')
        ? Math.min(28, (mask.feather ?? 22) * 0.45)
        : (mask.feather ?? 45);
      const rendered = alphaGridToCanvas(grid, sw, sh, w, h, edgeBlur);
      mctx.drawImage(rendered, 0, 0);
    }
  }

  if (mask.invert) {
    mctx.save();
    mctx.globalCompositeOperation = 'xor';
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(0, 0, w, h);
    mctx.restore();
  }

  // Sapuan rapikan universal (+ Tambah / - Kurangi) untuk semua jenis masking
  if (mask.type !== 'brush' && Array.isArray(mask.refineStrokes) && mask.refineStrokes.length) {
    drawBrushStrokes(mctx, mask.refineStrokes, w, h);
  }

  if (!bucket) {
    bucket = new Map();
    maskCanvasCache.set(cacheOwner, bucket);
  }
  if (bucket.size > 24) bucket.clear();
  bucket.set(sig, mc);
  return mc;
}

export function applyMasks(ctx, w, h, masks = [], sourceCanvas = null) {
  if (!Array.isArray(masks) || !masks.length) return;
  const refCanvas = sourceCanvas || ctx.canvas;

  for (const mask of masks) {
    if (!mask || mask.visible === false) continue;
    if (!isMaskAdjustmentActive(mask.adjustments)) continue;
    const hasRefine = Array.isArray(mask.refineStrokes) && mask.refineStrokes.length > 0;
    if (mask.type === 'brush' && (!mask.strokes || !mask.strokes.length) && !mask.invert) continue;
    if ((mask.type === 'linear' || mask.type === 'radial') && mask.placed === false && !mask.invert && !hasRefine) continue;

    const maskAlpha = buildMaskAlphaCanvas(mask, w, h, refCanvas);

    // Salin kondisi gambar saat ini ke layer sementara untuk adjustment lokal
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const lctx = layer.getContext('2d', { willReadFrequently: true });

    const blurAmt = Number(mask.adjustments?.blur || 0);
    if (blurAmt > 0) {
      const px = ((blurAmt / 100) * Math.max(w, h) * 0.014).toFixed(1);
      lctx.filter = `blur(${px}px)`;
      lctx.drawImage(ctx.canvas, 0, 0);
      lctx.filter = 'none';
    } else {
      lctx.drawImage(ctx.canvas, 0, 0);
    }

    const adjParams = { ...emptyParams(), ...(mask.adjustments || {}) };
    if (!isNeutral(adjParams)) {
      const imgData = lctx.getImageData(0, 0, w, h);
      applyAdjust(imgData, adjParams);
      lctx.putImageData(imgData, 0, 0);
    }

    // Potong layer dengan alpha mask lalu tempel ke kanvas utama
    lctx.globalCompositeOperation = 'destination-in';
    lctx.drawImage(maskAlpha, 0, 0);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  }
}

export function drawMaskOverlay(ctx, w, h, mask, sourceCanvas = null) {
  if (!mask) return;
  const hasRefine = Array.isArray(mask.refineStrokes) && mask.refineStrokes.length > 0;
  if (mask.type === 'brush' && (!mask.strokes || !mask.strokes.length) && !mask.invert) return;
  if ((mask.type === 'linear' || mask.type === 'radial') && mask.placed === false && !mask.invert && !hasRefine) return;

  const maskAlpha = buildMaskAlphaCanvas(mask, w, h, sourceCanvas || ctx.canvas);
  const tint = document.createElement('canvas');
  tint.width = w;
  tint.height = h;
  const tctx = tint.getContext('2d');
  tctx.drawImage(maskAlpha, 0, 0);
  tctx.globalCompositeOperation = 'source-in';
  tctx.fillStyle = 'rgba(232, 97, 60, 0.42)';
  tctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(tint, 0, 0);
  ctx.restore();
}
