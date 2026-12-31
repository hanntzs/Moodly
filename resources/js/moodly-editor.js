export function initMoodlyEditor() {
    const root = document.querySelector('[data-initial-mode]');
    const canvas = document.getElementById('moodly-canvas');
    if (!root || !canvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const histCanvas = document.getElementById('histogram-canvas');
    const histCtx = histCanvas ? histCanvas.getContext('2d') : null;

    const LABELS = {
        exposure: 'Terang',
        contrast: 'Ketegasan',
        highlights: 'Area Terang',
        shadows: 'Area Gelap',
        temperature: 'Hangat-Dingin',
        saturation: 'Kekuatan Warna',
        glow: 'Efek Glow',
        vignette: 'Gelap di Tepi',
    };

    const MOOD_PRESETS = {
        cozy: { exposure: 10, contrast: 8, highlights: -6, shadows: 12, temperature: 22, saturation: 12, glow: 25, vignette: 15 },
        sinematik: { exposure: -4, contrast: 22, highlights: -14, shadows: -6, temperature: -12, saturation: -8, glow: 10, vignette: 35 },
        dreamy: { exposure: 16, contrast: -12, highlights: 10, shadows: 18, temperature: 6, saturation: -10, glow: 55, vignette: 5 },
        moody: { exposure: -16, contrast: 18, highlights: -18, shadows: -12, temperature: -14, saturation: -20, glow: 8, vignette: 45 },
        segar: { exposure: 14, contrast: 10, highlights: 4, shadows: 14, temperature: -4, saturation: 24, glow: 12, vignette: 0 },
        retro: { exposure: 6, contrast: -6, highlights: -10, shadows: 14, temperature: 28, saturation: -14, glow: 22, vignette: 30 },
    };

    const AUTO_BASE = { exposure: 12, contrast: 8, highlights: -4, shadows: 10, temperature: 6, saturation: 6, glow: 20, vignette: 8 };

    let currentMode = root.dataset.initialMode || 'otomatis';
    let currentMood = root.dataset.initialMood || 'cozy';
    let moodIntensity = 70;
    let aspectRatio = 'orig';
    let showOriginal = false;

    let state = currentMode === 'mood'
        ? scalePreset(MOOD_PRESETS[currentMood] || MOOD_PRESETS.cozy, moodIntensity / 100)
        : currentMode === 'manual'
            ? { exposure: 0, contrast: 0, highlights: 0, shadows: 0, temperature: 0, saturation: 0, glow: 0, vignette: 0 }
            : { ...AUTO_BASE };

    const history = [JSON.stringify(state)];
    let historyIdx = 0;

    const sourceImg = new Image();
    sourceImg.crossOrigin = 'anonymous';

    const uploadedData = sessionStorage.getItem('moodly_uploaded_image');
    const uploadedName = sessionStorage.getItem('moodly_uploaded_name');
    if (uploadedName) {
        const fnEl = document.getElementById('editor-filename');
        if (fnEl) fnEl.textContent = uploadedName;
    }

    sourceImg.onload = () => {
        renderAll();
    };
    sourceImg.src = uploadedData || '/assets/moodly/baa8645cb69c5277.svg';

    function scalePreset(preset, factor) {
        const out = {};
        for (const k of Object.keys(preset)) {
            out[k] = Math.round(preset[k] * factor);
        }
        return out;
    }

    function pushHistory() {
        const snap = JSON.stringify(state);
        if (history[historyIdx] === snap) return;
        history.splice(historyIdx + 1);
        history.push(snap);
        historyIdx = history.length - 1;
    }

    function syncSlidersUI() {
        document.querySelectorAll('[data-slider]').forEach((input) => {
            const key = input.dataset.slider;
            if (key in state) {
                input.value = state[key];
            }
        });
        document.querySelectorAll('[data-slider-val]').forEach((el) => {
            const key = el.dataset.sliderVal;
            const v = state[key] ?? 0;
            el.textContent = v > 0 ? `+${v}` : `${v}`;
        });

        // Auto change tags
        const tagsBox = document.getElementById('auto-change-tags');
        if (tagsBox) {
            tagsBox.innerHTML = '';
            Object.entries(state).forEach(([k, v]) => {
                if (v === 0) return;
                const span = document.createElement('span');
                span.className = 'bg-[var(--color-bg-brand-soft)] rounded-full px-2.5 py-1 text-[12px] font-medium';
                const valStr = k === 'glow' || k === 'vignette' ? `${v}%` : (v > 0 ? `+${v}` : `${v}`);
                span.innerHTML = `${LABELS[k] || k} <strong class="text-[var(--color-text-brand)]">${valStr}</strong>`;
                tagsBox.appendChild(span);
            });
        }
    }

    function computeCrop(w, h) {
        if (aspectRatio === 'orig') return { sx: 0, sy: 0, sw: w, sh: h };
        const [rw, rh] = aspectRatio.split(':').map(Number);
        const target = rw / rh;
        const cur = w / h;
        if (cur > target) {
            const sw = h * target;
            return { sx: (w - sw) / 2, sy: 0, sw, sh: h };
        }
        const sh = w / target;
        return { sx: 0, sy: (h - sh) / 2, sw: w, sh };
    }

    function renderAll() {
        if (!sourceImg.complete || !sourceImg.naturalWidth) return;

        const maxDim = 900;
        const { sx, sy, sw, sh } = computeCrop(sourceImg.naturalWidth, sourceImg.naturalHeight);
        const scale = Math.min(1, maxDim / Math.max(sw, sh));
        const cw = Math.max(1, Math.round(sw * scale));
        const ch = Math.max(1, Math.round(sh * scale));

        canvas.width = cw;
        canvas.height = ch;

        ctx.filter = 'none';
        ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, cw, ch);

        const beforeBins = computeHistogramBins(ctx.getImageData(0, 0, cw, ch).data);

        if (!showOriginal) {
            const brightness = 100 + state.exposure * 0.9 + state.shadows * 0.25;
            const contrast = 100 + state.contrast * 0.9 - state.highlights * 0.15;
            const saturate = 100 + state.saturation * 1.1;
            const sepia = Math.max(0, state.temperature * 0.5);
            const hue = state.temperature < 0 ? state.temperature * 0.35 : 0;

            ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) sepia(${sepia}%) hue-rotate(${hue}deg)`;
            ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, cw, ch);
            ctx.filter = 'none';

            // AI Glow effect
            if (state.glow > 0) {
                ctx.save();
                ctx.globalAlpha = Math.min(0.45, state.glow / 180);
                ctx.globalCompositeOperation = 'screen';
                ctx.filter = 'blur(12px) brightness(115%)';
                ctx.drawImage(canvas, 0, 0);
                ctx.restore();
            }

            // Vignette
            if (state.vignette > 0) {
                ctx.save();
                const grad = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
                grad.addColorStop(0, 'rgba(0,0,0,0)');
                grad.addColorStop(1, `rgba(15,12,10,${Math.min(0.75, state.vignette / 110)})`);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, cw, ch);
                ctx.restore();
            }
        }

        const afterBins = computeHistogramBins(ctx.getImageData(0, 0, cw, ch).data);
        drawHistogram(beforeBins, afterBins);
        syncSlidersUI();
    }

    function computeHistogramBins(data) {
        const bins = new Array(24).fill(0);
        for (let i = 0; i < data.length; i += 16) {
            const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            const idx = Math.min(23, Math.floor((lum / 256) * 24));
            bins[idx]++;
        }
        const maxVal = Math.max(1, ...bins);
        return bins.map(v => v / maxVal);
    }

    function drawHistogram(beforeBins, afterBins) {
        if (!histCtx || !histCanvas) return;
        const w = histCanvas.width;
        const h = histCanvas.height;
        histCtx.clearRect(0, 0, w, h);
        const barW = w / beforeBins.length;
        beforeBins.forEach((v, i) => {
            const x = i * barW;
            const bh = Math.max(4, v * (h - 6));
            histCtx.fillStyle = '#e8ddcc';
            histCtx.fillRect(x + 1, h - bh, barW - 3, bh);

            const ah = Math.max(4, afterBins[i] * (h - 6));
            histCtx.fillStyle = 'rgba(232, 97, 60, 0.72)';
            histCtx.fillRect(x + 1, h - ah, barW - 3, ah);
        });
    }

    function switchMode(mode) {
        currentMode = mode;
        document.querySelectorAll('.mode-tab').forEach(btn => {
            const active = btn.dataset.modeTab === mode;
            btn.className = `mode-tab px-4 py-1.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                active
                    ? 'bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
            }`;
        });
        document.querySelectorAll('.mode-panel').forEach(panel => {
            panel.classList.toggle('hidden', panel.id !== `panel-${mode}`);
        });
    }

    // Event: Mode Tabs
    document.querySelectorAll('[data-mode-tab]').forEach(btn => {
        btn.addEventListener('click', () => switchMode(btn.dataset.modeTab));
    });

    // Event: Sliders
    document.querySelectorAll('[data-slider]').forEach(input => {
        input.addEventListener('input', () => {
            state[input.dataset.slider] = Number(input.value);
            renderAll();
        });
        input.addEventListener('change', pushHistory);
    });

    // Event: Mood selection
    const intensityRange = document.getElementById('mood-intensity-range');
    const intensityLabel = document.getElementById('mood-intensity-label');
    document.querySelectorAll('[data-select-mood]').forEach(btn => {
        btn.addEventListener('click', () => {
            currentMood = btn.dataset.selectMood;
            document.querySelectorAll('[data-select-mood]').forEach(b => {
                const active = b.dataset.selectMood === currentMood;
                b.className = `mood-select-card text-left p-3 rounded-2xl border-[1.5px] transition cursor-pointer flex items-center gap-2.5 ${
                    active ? 'border-[var(--color-border-brand)] bg-[var(--color-bg-brand-soft)]/50' : 'border-[var(--color-border-default)] hover:bg-[var(--color-bg-subtle)]'
                }`;
            });
            state = scalePreset(MOOD_PRESETS[currentMood] || MOOD_PRESETS.cozy, moodIntensity / 100);
            pushHistory();
            renderAll();
        });
    });

    intensityRange?.addEventListener('input', () => {
        moodIntensity = Number(intensityRange.value);
        if (intensityLabel) intensityLabel.textContent = `${moodIntensity}%`;
        state = scalePreset(MOOD_PRESETS[currentMood] || MOOD_PRESETS.cozy, moodIntensity / 100);
        renderAll();
    });
    intensityRange?.addEventListener('change', pushHistory);

    // Event: Aspect Ratio
    document.querySelectorAll('.aspect-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            aspectRatio = btn.dataset.aspect;
            document.querySelectorAll('.aspect-btn').forEach(b => {
                const active = b.dataset.aspect === aspectRatio;
                b.className = `aspect-btn px-3 py-1 rounded-full text-[13px] font-semibold transition cursor-pointer ${
                    active ? 'bg-[var(--color-bg-inverse)] text-[var(--color-text-inverse)]' : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)]'
                }`;
            });
            renderAll();
        });
    });

    // Event: Hold Original / Compare
    const holdBtn = document.getElementById('btn-hold-original');
    const topCompareBtn = document.getElementById('btn-compare-top');
    const setOriginal = (val) => { showOriginal = val; renderAll(); };
    holdBtn?.addEventListener('pointerdown', () => setOriginal(true));
    holdBtn?.addEventListener('pointerup', () => setOriginal(false));
    holdBtn?.addEventListener('pointerleave', () => { if (showOriginal) setOriginal(false); });
    topCompareBtn?.addEventListener('click', () => setOriginal(!showOriginal));

    // Event: Undo / Redo / Natural
    document.getElementById('btn-undo')?.addEventListener('click', () => {
        if (historyIdx > 0) {
            historyIdx--;
            state = JSON.parse(history[historyIdx]);
            renderAll();
        }
    });
    document.getElementById('btn-redo')?.addEventListener('click', () => {
        if (historyIdx < history.length - 1) {
            historyIdx++;
            state = JSON.parse(history[historyIdx]);
            renderAll();
        }
    });
    document.getElementById('btn-natural-reset')?.addEventListener('click', () => {
        state = { exposure: 4, contrast: 2, highlights: 0, shadows: 4, temperature: 2, saturation: 2, glow: 0, vignette: 0 };
        pushHistory();
        renderAll();
    });

    // Event: Replace Photo
    document.getElementById('editor-file-input')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            alert('Ukuran foto maksimal 5 MB.');
            return;
        }
        const overlay = document.getElementById('analyzing-overlay');
        overlay?.classList.remove('hidden');
        overlay?.classList.add('flex');

        const fnEl = document.getElementById('editor-filename');
        if (fnEl) fnEl.textContent = file.name;

        const reader = new FileReader();
        reader.onload = () => {
            sourceImg.src = reader.result;
            setTimeout(() => {
                overlay?.classList.add('hidden');
                overlay?.classList.remove('flex');
                state = { ...AUTO_BASE };
                pushHistory();
                renderAll();
            }, 650);
        };
        reader.readAsDataURL(file);
    });

    // Event: Asisten AI Popover
    const aiPopover = document.getElementById('ai-assistant-popover');
    const aiReply = document.getElementById('ai-reply-text');
    const toggleAi = (open) => {
        aiPopover?.classList.toggle('hidden', !open);
        aiPopover?.classList.toggle('flex', open);
    };
    document.getElementById('btn-toggle-ai')?.addEventListener('click', () => {
        const isHidden = aiPopover?.classList.contains('hidden');
        toggleAi(isHidden);
    });
    document.getElementById('btn-close-ai')?.addEventListener('click', () => toggleAi(false));

    const applyAiCommand = (cmd) => {
        const c = cmd.toLowerCase();
        if (c.includes('hangat') || c.includes('cozy')) {
            state.temperature = Math.min(50, state.temperature + 16);
            state.exposure = Math.min(50, state.exposure + 6);
            state.glow = Math.min(100, state.glow + 15);
            if (aiReply) aiReply.textContent = 'Sudah dibuat lebih hangat & cozy (Hangat-Dingin dan Efek Glow dinaikkan). Kamu tetap bisa geser slidernya.';
        } else if (c.includes('glow') || c.includes('efek')) {
            state.glow = Math.min(100, state.glow + 30);
            if (aiReply) aiReply.textContent = 'Efek Glow lembut ditambahkan! Geser slider Efek Glow jika ingin lebih halus.';
        } else if (c.includes('terang')) {
            state.exposure = Math.min(50, state.exposure + 14);
            state.shadows = Math.min(50, state.shadows + 10);
            if (aiReply) aiReply.textContent = 'Foto diterangkan secara merata tanpa membuat area terang pecah.';
        } else if (c.includes('natural') || c.includes('reset')) {
            state = { exposure: 4, contrast: 2, highlights: 0, shadows: 4, temperature: 2, saturation: 2, glow: 0, vignette: 0 };
            if (aiReply) aiReply.textContent = 'Dikembalikan ke Mode Natural agar tetap terlihat seperti foto asli.';
        } else {
            state.contrast = Math.min(50, state.contrast + 8);
            state.saturation = Math.min(50, state.saturation + 8);
            if (aiReply) aiReply.textContent = `Perintah "${cmd}" diterapkan secara seimbang. Silakan cek perubahannya di slider.`;
        }
        pushHistory();
        renderAll();
    };

    document.querySelectorAll('[data-ai-cmd]').forEach(btn => {
        btn.addEventListener('click', () => applyAiCommand(btn.dataset.aiCmd));
    });
    document.getElementById('ai-prompt-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('ai-prompt-input');
        if (input && input.value.trim()) {
            applyAiCommand(input.value.trim());
            input.value = '';
        }
    });

    // Event: Export / Save Modal
    const exportModal = document.getElementById('guest-export-modal');
    const openExport = () => {
        exportModal?.classList.remove('hidden');
        exportModal?.classList.add('flex');
    };
    document.getElementById('btn-export-top')?.addEventListener('click', openExport);
    document.getElementById('btn-save-accept')?.addEventListener('click', openExport);
    document.getElementById('close-export-modal')?.addEventListener('click', () => {
        exportModal?.classList.add('hidden');
        exportModal?.classList.remove('flex');
    });
    document.getElementById('btn-download-direct')?.addEventListener('click', () => {
        const link = document.createElement('a');
        link.download = 'moodly-edit.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
        exportModal?.classList.add('hidden');
        exportModal?.classList.remove('flex');
    });
}
