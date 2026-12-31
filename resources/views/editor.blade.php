@extends('layouts.app')
@section('title', isset($photo) ? 'Edit · ' . $photo->original_name : 'Studio Editor')
@section('hide-chrome', '1')
@section('body-class', 'is-editor-page')

@php
  $sliderMap = $sliders->keyBy('key');
  $groups = [
    [
      'id' => 'cahaya',
      'title' => 'Cahaya',
      'collapsed' => false,
      'preview' => 'Terang, Ketegasan, Area Paling Terang, Area Paling Gelap',
      'keys' => ['terang', 'ketegasan', 'area_paling_terang', 'area_paling_gelap'],
    ],
    [
      'id' => 'warna',
      'title' => 'Warna',
      'collapsed' => false,
      'preview' => 'Hangat-Dingin, Nuansa Hijau-Ungu, Kekuatan Warna, Warna Lembut',
      'keys' => ['hangat_dingin', 'nuansa_hijau_ungu', 'kekuatan_warna', 'warna_lembut'],
    ],
    [
      'id' => 'efek',
      'title' => 'Efek',
      'collapsed' => true,
      'preview' => 'Ketajaman, Gelap di Tepi, Efek Butiran',
      'keys' => ['ketajaman', 'gelap_di_tepi', 'efek_butiran'],
    ],
  ];

  $moodlyPayload = [
    'sliders' => $sliders->values(),
    'moods' => $moods->values(),
    'rules' => $rules,
    'presets' => $presets->values(),
    'auth' => auth()->check(),
    'userName' => auth()->user()?->name,
    'csrf' => csrf_token(),
    'routes' => [
      'editor' => route('editor'),
      'editorOpenBase' => url('/editor/foto'),
      'save' => route('editor.save'),
      'login' => route('login'),
      'register' => route('register'),
      'gallery' => route('gallery.index'),
      'galleryDestroy' => url('/galeri'),
      'presetsIndex' => route('presets.index'),
      'presetStore' => route('presets.store'),
      'presetDestroy' => url('/preset'),
      'recipePdf' => route('editor.recipePdf'),
    ],
    'photo' => isset($photo) ? [
      'id' => $photo->id,
      'original_name' => $photo->original_name,
      'url' => route('gallery.original', $photo),
      'mode' => $photo->mode,
      'mood_id' => $photo->mood_id,
      'mood_intensity' => $photo->mood_intensity ?? 100,
      'adjustments' => $photo->adjustments ?? [],
      'ai_analysis' => $photo->ai_analysis ?? [],
      'crop_ratio' => $photo->crop_ratio,
      'rotation' => $photo->rotation ?? 0,
    ] : null,
    'initial' => $initial ?? null,
  ];
@endphp

@section('content')
<div class="m-editor-shell {{ isset($photo) ? '' : 'is-empty' }}" id="editor">
  {{-- ==================== TOP BAR (64px) ==================== --}}
  <header class="m-editor-topbar">
    <div class="m-editor-topbar-left">
      <a href="{{ route('home') }}" class="text-decoration-none" title="Kembali ke Beranda Moodly">
        <x-logo :compact="true" />
      </a>
      <span class="m-vdivider d-none d-sm-inline-block"></span>
      <div class="m-editor-file-meta">
        <div class="d-flex align-items-center gap-2">
          <span class="m-editor-filename" id="fileNameDisplay">{{ isset($photo) ? $photo->original_name : 'Belum ada foto' }}</span>
          <button type="button" class="m-btn m-btn-ghost m-btn-sm py-1 px-2 d-none d-md-inline-flex" id="btnTopUpload" title="Unggah atau ganti foto">
            <x-icon name="upload" :size="14" />
            <span id="btnTopUploadLabel">{{ isset($photo) ? 'Ganti' : 'Unggah' }}</span>
          </button>
          @auth
            <button type="button"
                    class="m-icon-btn is-ghost {{ isset($photo) ? '' : 'd-none' }}"
                    style="width:30px;height:30px;color:var(--color-status-error)"
                    id="btnDeleteCurrentDraft"
                    title="Hapus draft foto ini"
                    aria-label="Hapus draft foto ini">
              <x-icon name="trash" :size="15" />
            </button>
          @endauth
        </div>
        <div class="m-editor-status" id="saveStatusText">
          @if(isset($photo))
            Tersimpan di Draft Foto Saya
          @else
            Unggah foto untuk mulai mengedit
          @endif
        </div>
      </div>
    </div>

    {{-- Desktop Mode Tabs --}}
    <div class="m-mode-tabs" role="tablist" aria-label="Mode edit Moodly">
      <button type="button" class="m-mode-tab is-active" role="tab" data-mode-tab="otomatis" aria-selected="true">
        <x-icon name="sparkles" :size="16" />
        <span>Otomatis</span>
      </button>
      <button type="button" class="m-mode-tab" role="tab" data-mode-tab="mood" aria-selected="false">
        <x-icon name="palette" :size="16" />
        <span>Mood</span>
      </button>
      <button type="button" class="m-mode-tab" role="tab" data-mode-tab="manual" aria-selected="false">
        <x-icon name="sliders" :size="16" />
        <span>Manual</span>
      </button>
      <button type="button" class="m-mode-tab" role="tab" data-mode-tab="masking" aria-selected="false">
        <x-icon name="layers" :size="16" />
        <span>Masking</span>
      </button>
    </div>

    <div class="m-editor-topbar-right">
      <button type="button" class="m-icon-btn d-md-none" id="btnTopUploadMobile" title="Unggah foto">
        <x-icon name="upload" :size="17" />
      </button>
      @auth
        <a href="{{ route('gallery.index') }}" class="m-icon-btn d-none d-lg-inline-flex" title="Buka Draft Foto Saya">
          <x-icon name="image" :size="17" />
        </a>
      @endauth
      <button type="button" class="m-icon-btn" id="btnUndo" title="Urungkan (Ctrl+Z)" disabled>
        <x-icon name="undo" :size="17" />
      </button>
      <button type="button" class="m-icon-btn" id="btnRedo" title="Ulangi (Ctrl+Y)" disabled>
        <x-icon name="redo" :size="17" />
      </button>
      <button type="button" class="m-btn m-btn-primary m-btn-md" id="btnOpenExport" {{ isset($photo) ? '' : 'disabled' }}>
        <span>Ekspor</span>
        <x-icon name="download" :size="16" />
      </button>
    </div>
  </header>

  {{-- ==================== EDITOR BODY ==================== --}}
  <div class="m-editor-body">
    {{-- ---------- LEFT / CENTER: CANVAS WORKSPACE ---------- --}}
    <section class="m-canvas-area" aria-label="Area kanvas foto">
      {{-- Empty Canvas State (sebelum foto diunggah) --}}
      <div class="m-empty-canvas" id="emptyCanvasState" tabindex="0" role="button" aria-label="Unggah foto untuk mulai mengedit">
        <span class="m-feature-icon"><x-icon name="upload" :size="26" /></span>
        <h2 class="h5 fw-bold mb-0">Belum ada foto di kanvas</h2>
        <p class="small mb-2" style="color:var(--color-text-secondary); max-width:340px; line-height:1.55">
          Seret fotomu ke sini atau pilih dari perangkat (JPG, PNG, WebP &middot; maks. 5 MB). Foto asli tetap utuh.
        </p>
        <button type="button" class="m-btn m-btn-primary m-btn-md" id="btnEmptyUpload">
          <x-icon name="upload" :size="16" />
          <span>Unggah Foto</span>
        </button>
      </div>

      <div class="m-photo-stage" id="photoStage">
        <canvas id="canvas"></canvas>

        <svg class="m-mask-guide-svg" id="maskGuideSvg" aria-hidden="true"></svg>
        <button type="button" class="m-sun-handle" id="sunHandle" title="Geser arah sinar matahari" aria-label="Geser posisi sumber sinar matahari"></button>
        <button type="button" class="m-mask-handle" id="maskHandle" title="Geser posisi area masking" aria-label="Geser posisi area masking"></button>
        <button type="button" class="m-mask-rotate-handle" id="maskRotateHandle" title="Seret untuk memutar arah gradien" aria-label="Putar arah gradien"><x-icon name="rotate-cw" :size="13" /></button>
        <div class="m-brush-cursor" id="brushCursor" aria-hidden="true"></div>

        <div class="m-mask-paint-hint" id="maskPaintHint">
          <x-icon name="brush" :size="13" />
          <span id="maskPaintHintText">Usap foto untuk menandai area masking</span>
        </div>

        <div class="m-effect-badge" id="effectBadge">
          <x-icon name="sun" :size="14" />
          <span id="effectBadgeText">Sinar Matahari &middot; 60%</span>
        </div>

        <button type="button" class="m-hold-pill" id="holdBeforePill">
          <x-icon name="eye" :size="14" />
          <span id="holdBeforeLabel">Tahan foto untuk lihat aslinya</span>
        </button>

        <div class="m-analyzing-overlay" id="analyzingOverlay" aria-hidden="true">
          <div class="m-analyzing-card">
            <span class="m-status-icon" style="width:44px;height:44px">
              <x-icon name="sparkles" :size="20" />
            </span>
            <div>
              <div class="fw-bold" style="font-size:16px">AI sedang menganalisis fotomu...</div>
              <div class="small mt-1" style="color:var(--color-text-secondary)">Memeriksa cahaya, warna, dan detail tanpa mengubah foto asli.</div>
            </div>
            <div class="m-progress-track">
              <div class="m-progress-fill" id="analyzingBar"></div>
            </div>
            <div class="w-100 text-start d-flex flex-column gap-1 small" style="color:var(--color-text-secondary)">
              <div class="d-flex align-items-center gap-2" data-analyze-step="1">
                <x-icon name="check" :size="14" style="color:var(--color-status-success)" />
                <span>Membaca pencahayaan &amp; bayangan</span>
              </div>
              <div class="d-flex align-items-center gap-2 opacity-50" data-analyze-step="2">
                <x-icon name="check" :size="14" style="color:var(--color-status-success)" />
                <span>Menyeimbangkan warna hangat-dingin</span>
              </div>
              <div class="d-flex align-items-center gap-2 opacity-50" data-analyze-step="3">
                <x-icon name="check" :size="14" style="color:var(--color-status-success)" />
                <span>Menjaga hasil tetap natural</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {{-- Floating Canvas Toolbar --}}
      <div class="m-canvas-toolbar" role="toolbar" aria-label="Alat kanvas">
        <button type="button" class="m-btn m-btn-ghost m-btn-sm" id="btnZoom" title="Perbesar / kembalikan ukuran">
          <x-icon name="zoom-in" :size="15" />
          <span id="zoomLabel">100%</span>
        </button>
        <button type="button" class="m-icon-btn is-ghost" style="width:34px;height:34px" id="btnGeoReset" title="Reset putar &amp; rasio">
          <x-icon name="reset" :size="15" />
        </button>
        <button type="button" class="m-icon-btn is-ghost" style="width:34px;height:34px" id="btnRotate" title="Putar 90° searah jarum jam">
          <x-icon name="rotate-cw" :size="15" />
        </button>
        <span class="m-vdivider" style="height:20px"></span>
        <button type="button" class="m-ratio-pill is-active" data-ratio="free">Asli</button>
        <button type="button" class="m-ratio-pill" data-ratio="1:1">1:1</button>
        <button type="button" class="m-ratio-pill" data-ratio="4:5">4:5</button>
        <button type="button" class="m-ratio-pill" data-ratio="9:16">9:16</button>
      </div>

      {{-- Floating Tanya AI Button --}}
      <button type="button" class="m-btn m-btn-primary m-btn-md m-ai-fab" id="btnOpenAi">
        <x-icon name="sparkles" :size="16" />
        <span>Tanya AI</span>
      </button>

      {{-- Asisten AI Popover --}}
      <div class="m-ai-popover" id="aiPopover" role="dialog" aria-label="Asisten AI Moodly">
        <div class="d-flex align-items-center justify-content-between gap-2 pb-1 border-bottom" style="border-color:var(--color-border-default)!important">
          <div class="d-flex align-items-center gap-2">
            <span class="m-ai-avatar"><x-icon name="sparkles" :size="16" /></span>
            <div>
              <div class="fw-bold" style="font-size:14px; line-height:1.2">Asisten AI Moodly</div>
              <div style="font-size:11.5px; color:var(--color-text-secondary)">Perintah dengan bahasa sehari-hari</div>
            </div>
          </div>
          <button type="button" class="m-icon-btn is-ghost" style="width:32px;height:32px" id="btnCloseAi" aria-label="Tutup Asisten AI">
            <x-icon name="x" :size="16" />
          </button>
        </div>

        <div class="m-ai-messages" id="aiMessages">
          <div class="m-ai-msg">
            <span class="m-ai-avatar" style="width:26px;height:26px"><x-icon name="sparkles" :size="13" /></span>
            <div class="m-ai-bubble">
              Halo! Ceritakan suasana atau efek yang kamu mau, misalnya <strong>&ldquo;tambah sinar matahari dari kiri atas&rdquo;</strong> atau <strong>&ldquo;buat lebih hangat&rdquo;</strong>.
            </div>
          </div>
        </div>

        <div class="m-ai-chips" id="aiQuickChips">
          <button type="button" class="m-ai-chip" data-ai-prompt="Tambah sinar matahari dari kiri atas">Sinar matahari</button>
          <button type="button" class="m-ai-chip" data-ai-prompt="Glow lembut">Glow lembut</button>
          <button type="button" class="m-ai-chip" data-ai-prompt="Vignette dramatis">Vignette dramatis</button>
          <button type="button" class="m-ai-chip" data-ai-prompt="Tambah kabut pagi">Kabut pagi</button>
          <button type="button" class="m-ai-chip" data-ai-prompt="Tambah suar lensa">Suar lensa</button>
          <button type="button" class="m-ai-chip" data-ai-prompt="Efek golden hour">Golden hour</button>
        </div>

        <form class="m-ai-input-row" id="aiForm">
          <input type="text" id="aiInput" placeholder="Ketik perintah, mis. lebih cerah..." autocomplete="off">
          <button type="submit" class="m-ai-send" aria-label="Kirim perintah AI">
            <x-icon name="arrow-right" :size="16" />
          </button>
        </form>
        <div class="text-center" style="font-size:11px; color:var(--color-text-muted)">
          AI hanya mengatur slider dan efek. Foto asli tetap utuh.
        </div>
      </div>
    </section>

    {{-- ---------- RIGHT PANEL (400px Desktop / Bottom Sheet Mobile) ---------- --}}
    <aside class="m-editor-panel" aria-label="Panel kontrol edit">
      <div class="m-mobile-tabs-bar d-none">
        <div class="m-mode-tabs w-100 justify-content-between" role="tablist">
          <button type="button" class="m-mode-tab is-active flex-fill justify-content-center" data-mode-tab="otomatis">
            <x-icon name="sparkles" :size="15" /> <span>Otomatis</span>
          </button>
          <button type="button" class="m-mode-tab flex-fill justify-content-center" data-mode-tab="mood">
            <x-icon name="palette" :size="15" /> <span>Mood</span>
          </button>
          <button type="button" class="m-mode-tab flex-fill justify-content-center" data-mode-tab="manual">
            <x-icon name="sliders" :size="15" /> <span>Manual</span>
          </button>
          <button type="button" class="m-mode-tab flex-fill justify-content-center" data-mode-tab="masking">
            <x-icon name="layers" :size="15" /> <span>Masking</span>
          </button>
        </div>
      </div>

      {{-- ========== LAPISAN 1: OTOMATIS ========== --}}
      <div class="m-panel-pane is-active" id="paneOtomatis" data-pane="otomatis">
        <div class="m-panel-scroll">
          <div class="m-status-card">
            <span class="m-status-icon"><x-icon name="sparkles" :size="16" /></span>
            <div class="flex-fill">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <strong style="font-size:13.5px" id="autoStatusTitle">Menunggu foto</strong>
              </div>
              <p class="small mb-2 mt-1" style="color:var(--color-text-secondary); line-height:1.45" id="autoDiagnosis">
                Unggah fotomu dulu untuk mulai analisis otomatis.
              </p>
              <button type="button" class="m-btn m-btn-secondary m-btn-sm py-1 px-2" id="btnReAuto" style="font-size:12px">
                <x-icon name="sparkles" :size="13" />
                <span>Analisis ulang</span>
              </button>
            </div>
          </div>

          <div>
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span class="fw-bold" style="font-size:13.5px">Yang diubah otomatis</span>
              <span class="small" style="font-size:12px; color:var(--color-text-muted)" id="autoChangeCount">0 perubahan</span>
            </div>
            <div class="d-flex flex-wrap gap-2" id="autoChangeTags"></div>
          </div>

          <div class="m-histogram-card">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span class="fw-bold" style="font-size:13px">Histogram Cahaya</span>
              <div class="d-flex align-items-center gap-3" style="font-size:11.5px; color:var(--color-text-secondary)">
                <span class="d-inline-flex align-items-center gap-1">
                  <span style="width:8px;height:8px;border-radius:50%;background:#D9CAB3;display:inline-block"></span> Sebelum
                </span>
                <span class="d-inline-flex align-items-center gap-1">
                  <span style="width:8px;height:8px;border-radius:50%;background:#E8613C;display:inline-block"></span> Sesudah
                </span>
              </div>
            </div>
            <div style="height:104px; position:relative">
              <canvas id="histChart"></canvas>
            </div>
          </div>

          <div class="m-ai-layers-section d-none" data-ai-layers-box></div>

          <div>
            <div class="fw-bold mb-2" style="font-size:13.5px">Slider tersinkron</div>
            <div class="d-flex flex-column gap-2" id="syncedSliders"></div>
            <button type="button" class="m-btn m-btn-ghost m-btn-sm w-100 mt-2 justify-content-between" data-switch-mode="manual">
              <span>Lihat semua 11 slider di Manual</span>
              <x-icon name="arrow-right" :size="15" />
            </button>
          </div>
        </div>

        <div class="m-panel-footer">
          <div class="m-panel-footer-row">
            <button type="button" class="m-natural-toggle" data-natural-toggle aria-pressed="false">
              <x-icon name="shield" :size="15" />
              <span data-natural-label>Rentang Penuh &middot; 100</span>
            </button>
            <button type="button" class="m-btn m-btn-secondary m-btn-md flex-fill" data-save-draft>
              <x-icon name="bookmark" :size="15" />
              <span>Simpan ke Draft</span>
            </button>
          </div>
        </div>
      </div>

      {{-- ========== LAPISAN 2: MOOD ========== --}}
      <div class="m-panel-pane" id="paneMood" data-pane="mood">
        <div class="m-panel-scroll">
          <div>
            <div class="moodly-overline mb-2">PALING COCOK UNTUK FOTOMU</div>
            <div class="m-mood-tiles" id="recommendedMoods"></div>
          </div>

          <div>
            <div class="fw-bold mb-2" style="font-size:13.5px">Mood lain</div>
            <div class="d-flex flex-wrap gap-2" id="otherMoods">
              @foreach($moods as $m)
                <button type="button" class="m-mood-chip" data-mood-id="{{ $m->id }}">
                  <span class="m-mood-dot" style="background:{{ $m->color }}"></span>
                  <span>{{ $m->name }}</span>
                </button>
              @endforeach
            </div>
          </div>

          <div class="p-3 rounded-4" style="background:var(--color-bg-subtle)">
            <div class="d-flex justify-content-between align-items-center mb-2" style="font-size:13.5px; font-weight:600">
              <span>Intensitas <span id="moodIntensityName">Cozy</span></span>
              <span style="color:var(--color-text-brand)" id="moodIntensityVal">100%</span>
            </div>
            <input type="range" class="m-slider-range" id="moodIntensity" min="0" max="100" value="100" style="--pct:100%" aria-label="Intensitas mood">
          </div>

          <div class="m-ai-layers-section d-none" data-ai-layers-box></div>

          <div class="m-recipe-card">
            <div class="d-flex align-items-center justify-content-between">
              <span class="fw-bold" style="font-size:13.5px">Resep <span id="moodRecipeTitle">Cozy</span></span>
              <span class="small" style="font-size:11.5px; color:var(--color-text-muted)" id="moodRecipeDesc"></span>
            </div>
            <div class="d-flex flex-wrap gap-2" id="moodRecipeTags"></div>
            <button type="button" class="m-btn m-btn-ghost m-btn-sm justify-content-between px-2" data-switch-mode="manual">
              <span>Atur lebih detail</span>
              <x-icon name="sliders" :size="15" />
            </button>
          </div>
        </div>

        <div class="m-panel-footer">
          <div class="m-panel-footer-row">
            <button type="button" class="m-natural-toggle" data-natural-toggle aria-pressed="false">
              <x-icon name="shield" :size="15" />
              <span data-natural-label>Rentang Penuh &middot; 100</span>
            </button>
            <button type="button" class="m-btn m-btn-secondary m-btn-md flex-fill" data-save-draft>
              <x-icon name="bookmark" :size="15" />
              <span>Simpan ke Draft</span>
            </button>
          </div>
        </div>
      </div>

      {{-- ========== LAPISAN 3: MANUAL ========== --}}
      <div class="m-panel-pane" id="paneManual" data-pane="manual">
        <div class="m-panel-scroll">
          <div class="p-3 rounded-4 {{ $presets->isEmpty() ? 'd-none' : '' }}" id="presetBox" style="background:var(--color-bg-subtle)">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span class="fw-bold" style="font-size:12.5px">Preset saya</span>
              <a href="{{ route('presets.index') }}" class="small text-decoration-none fw-semibold" style="font-size:12px; color:var(--color-text-brand)">Kelola &rarr;</a>
            </div>
            <div class="d-flex flex-wrap gap-2" id="presetChips"></div>
          </div>

          <div class="m-ai-layers-section d-none" data-ai-layers-box></div>

          <div class="d-flex align-items-center justify-content-between">
            <span class="small fw-semibold" style="color:var(--color-text-secondary)">11 slider bahasa sehari-hari</span>
            <span class="m-mode-badge" id="manualActiveCount">0 aktif</span>
          </div>

          @foreach($groups as $grp)
            <div class="m-acc-group {{ $grp['collapsed'] ? 'is-collapsed' : '' }}" data-acc="{{ $grp['id'] }}">
              <button type="button" class="m-acc-header" data-acc-toggle>
                <span class="fw-bold" style="font-size:14px">{{ $grp['title'] }}</span>
                <x-icon name="chevron-down" :size="17" class="m-acc-chevron" />
              </button>
              <div class="m-acc-preview">{{ $grp['preview'] }}</div>
              <div class="m-acc-body d-flex flex-column gap-1 pt-1">
                @foreach($grp['keys'] as $sKey)
                  @php $s = $sliderMap->get($sKey); @endphp
                  @if($s)
                    <div class="m-slider-item" data-slider-item="{{ $s['key'] }}">
                      <div class="m-slider-head">
                        <label for="slider-{{ $s['key'] }}" class="mb-0" style="cursor:pointer">{{ $s['name'] }}</label>
                        <div class="d-flex align-items-center">
                          <span class="m-slider-val" id="val-{{ $s['key'] }}">0</span>
                          <button type="button" class="m-slider-reset" data-reset-slider="{{ $s['key'] }}" title="Reset {{ $s['name'] }} ke 0" aria-label="Reset {{ $s['name'] }}">
                            <x-icon name="reset" :size="13" />
                          </button>
                        </div>
                      </div>
                      @php $pct = $s['min'] < 0 ? 50 : 0; @endphp
                      <input type="range"
                             id="slider-{{ $s['key'] }}"
                             class="m-slider-range"
                             data-slider="{{ $s['key'] }}"
                             min="{{ $s['min'] }}"
                             max="{{ $s['max'] }}"
                             value="{{ $s['default'] }}"
                             style="--pct:{{ $pct }}%">
                      <div class="m-slider-hint">{{ $s['hint'] }}</div>
                    </div>
                  @endif
                @endforeach
              </div>
            </div>
          @endforeach
        </div>

        <div class="m-panel-footer">
          <div class="m-panel-footer-row">
            <button type="button" class="m-btn m-btn-ghost m-btn-md" id="btnResetAll">
              <x-icon name="reset" :size="15" />
              <span>Reset semua</span>
            </button>
            <button type="button" class="m-btn m-btn-secondary m-btn-md flex-fill" id="btnOpenSavePreset">
              <x-icon name="bookmark" :size="15" />
              <span>Simpan preset</span>
            </button>
          </div>
          <button type="button" class="m-btn m-btn-secondary m-btn-sm w-100" data-save-draft>
            <span>Simpan ke Draft Foto Saya</span>
          </button>
        </div>
      </div>

      {{-- ========== LAPISAN 4: MASKING (12 JENIS MASKING) ========== --}}
      <div class="m-panel-pane" id="paneMasking" data-pane="masking">
        <div class="m-panel-scroll">
          {{-- Daftar Layer Masking Aktif (muncul saat sudah ada >= 1 mask) --}}
          <div id="maskLayersBox"></div>

          {{-- Menu Pilih 12 Jenis Masking (gaya katalog lengkap seperti referensi) --}}
          <div class="m-mask-picker" id="maskPickerMenu">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span class="fw-bold" style="font-size:13.5px">Buat masking baru</span>
              <button type="button" class="btn btn-link p-0 text-decoration-none small fw-semibold d-none" id="btnCloseMaskPicker" style="font-size:12px; color:var(--color-text-brand)">
                Kembali ke edit
              </button>
            </div>

            {{-- Grup 1: 3 Kartu Utama (Subjek, Langit, Latar Belakang) --}}
            <div class="m-mask-hero-grid">
              <button type="button" class="m-mask-hero-tile" data-add-mask="subject">
                <span class="m-mask-hero-box"><x-icon name="mask-subject" :size="26" /></span>
                <span class="m-mask-hero-label">Subjek</span>
              </button>
              <button type="button" class="m-mask-hero-tile" data-add-mask="sky">
                <span class="m-mask-hero-box"><x-icon name="mask-sky" :size="26" /></span>
                <span class="m-mask-hero-label">Langit</span>
              </button>
              <button type="button" class="m-mask-hero-tile" data-add-mask="background">
                <span class="m-mask-hero-box"><x-icon name="mask-background" :size="26" /></span>
                <span class="m-mask-hero-label">Latar Belakang</span>
              </button>
            </div>

            <div class="m-mask-divider"></div>

            {{-- Grup 2: Lanskap & Objek --}}
            <div class="m-mask-list-group">
              <button type="button" class="m-mask-row-btn" data-add-mask="landscape">
                <x-icon name="mask-landscape" :size="19" />
                <span>Lanskap</span>
              </button>
              <button type="button" class="m-mask-row-btn" data-add-mask="object">
                <x-icon name="mask-object" :size="19" />
                <span>Objek</span>
              </button>
            </div>

            <div class="m-mask-divider"></div>

            {{-- Grup 3: Brush, Gradien Linier, Gradien Radial --}}
            <div class="m-mask-list-group">
              <button type="button" class="m-mask-row-btn" data-add-mask="brush">
                <x-icon name="brush" :size="19" />
                <span>Brush</span>
              </button>
              <button type="button" class="m-mask-row-btn" data-add-mask="linear">
                <x-icon name="mask-linear" :size="19" />
                <span>Gradien Linier</span>
              </button>
              <button type="button" class="m-mask-row-btn" data-add-mask="radial">
                <x-icon name="mask-radial" :size="19" />
                <span>Gradien Radial</span>
              </button>
            </div>

            <div class="m-mask-divider"></div>

            {{-- Grup 4: Rentang Warna, Rentang Luminans, Rentang Kedalaman --}}
            <div class="m-mask-list-group">
              <button type="button" class="m-mask-row-btn" data-add-mask="color_range">
                <x-icon name="mask-color" :size="19" />
                <span>Rentang Warna</span>
              </button>
              <button type="button" class="m-mask-row-btn" data-add-mask="luminance_range">
                <x-icon name="mask-luminance" :size="19" />
                <span>Rentang Luminans</span>
              </button>
              <button type="button" class="m-mask-row-btn" data-add-mask="depth_range">
                <x-icon name="mask-depth" :size="19" />
                <span>Rentang Kedalaman</span>
              </button>
            </div>

            <div class="m-mask-divider"></div>

            {{-- Grup 5: Orang --}}
            <div class="m-mask-list-group">
              <button type="button" class="m-mask-row-btn" data-add-mask="people">
                <x-icon name="mask-people" :size="19" />
                <span>Orang</span>
              </button>
            </div>
          </div>

          {{-- Editor Kontrol & Slider untuk Masking Aktif --}}
          <div class="d-none flex-column gap-3" id="maskEditorBody">
            <div class="m-mask-subbar">
              <span class="small" style="font-size:11.5px; color:var(--color-text-secondary)">
                Overlay otomatis hilang saat geser adjust
              </span>
              <label class="d-inline-flex align-items-center gap-2 small fw-semibold flex-shrink-0" style="cursor:pointer">
                <input type="checkbox" class="form-check-input m-0" id="maskInvertToggle">
                <span>Balik area</span>
              </label>
            </div>

            {{-- Rapikan Masking (+ Tambah / - Kurangi) untuk semua jenis masking --}}
            <div class="m-mask-refine-box d-none flex-column gap-2" id="maskRefineBox">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <span class="fw-semibold" style="font-size:12.5px">Rapikan masking</span>
                <button type="button" class="btn btn-link p-0 text-decoration-none small fw-semibold d-none" id="btnClearRefineStrokes" style="font-size:11.5px; color:var(--color-status-error)">
                  Reset sapuan
                </button>
              </div>
              <div class="m-mask-refine-actions">
                <button type="button" class="m-mask-refine-btn" data-refine-mode="add">
                  <x-icon name="plus" :size="14" />
                  <span>Tambah</span>
                </button>
                <button type="button" class="m-mask-refine-btn" data-refine-mode="erase">
                  <x-icon name="minus" :size="14" />
                  <span>Kurangi</span>
                </button>
              </div>
              <div class="d-none flex-column gap-2 pt-1" id="maskRefineSliders">
                <div class="small" style="font-size:11.5px; color:var(--color-text-secondary)" id="maskRefineHint">
                  Usap langsung di atas foto untuk menambahkan area masking.
                </div>
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Ukuran kuas</span>
                    <span style="color:var(--color-text-brand)" id="maskRefineSizeVal">18%</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskRefineSize" min="3" max="100" value="18" style="--pct:15%">
                </div>
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Kelembutan tepi</span>
                    <span style="color:var(--color-text-brand)" id="maskRefineFeatherVal">45%</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskRefineFeather" min="0" max="100" value="45" style="--pct:45%">
                </div>
              </div>
            </div>

            {{-- Kontrol Otomatis (Subjek / Langit / Latar Belakang) --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskAutoControls" style="background:var(--color-bg-subtle)">
              <div class="small" id="maskAutoHint" style="font-size:12px; color:var(--color-text-secondary)">
                Area dideteksi otomatis. Geser sensitivitas untuk memperluas atau mempersempit seleksi.
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Sensitivitas deteksi</span>
                  <span style="color:var(--color-text-brand)" id="maskAutoSensVal">55%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskAutoSens" min="5" max="100" value="55" style="--pct:53%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan tepi</span>
                  <span style="color:var(--color-text-brand)" id="maskAutoFeatherVal">45%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskAutoFeather" min="0" max="100" value="45" style="--pct:45%">
              </div>
            </div>

            {{-- Kontrol Lanskap --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskLandscapeControls" style="background:var(--color-bg-subtle)">
              <div class="small fw-semibold" style="font-size:12px; color:var(--color-text-secondary)">Target area lanskap</div>
              <div class="m-ai-pos-pills">
                <button type="button" class="m-ai-pos-btn is-active" data-landscape-target="all">Semua</button>
                <button type="button" class="m-ai-pos-btn" data-landscape-target="vegetation">Vegetasi</button>
                <button type="button" class="m-ai-pos-btn" data-landscape-target="water">Air</button>
                <button type="button" class="m-ai-pos-btn" data-landscape-target="ground">Tanah</button>
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Sensitivitas</span>
                  <span style="color:var(--color-text-brand)" id="maskLandSensVal">55%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskLandSens" min="5" max="100" value="55" style="--pct:53%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan tepi</span>
                  <span style="color:var(--color-text-brand)" id="maskLandFeatherVal">45%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskLandFeather" min="0" max="100" value="45" style="--pct:45%">
              </div>
            </div>

            {{-- Kontrol Objek (Klik Objek di Foto) --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskObjectControls" style="background:var(--color-bg-subtle)">
              <div class="small" style="font-size:12px; color:var(--color-text-secondary)">
                Klik langsung pada objek di foto (atau geser titik target) untuk menyeleksi objek tersebut.
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Toleransi warna objek</span>
                  <span style="color:var(--color-text-brand)" id="maskObjTolVal">42%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskObjTol" min="5" max="100" value="42" style="--pct:39%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Batas jangkauan</span>
                  <span style="color:var(--color-text-brand)" id="maskObjRadVal">55%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskObjRad" min="15" max="100" value="55" style="--pct:47%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan tepi</span>
                  <span style="color:var(--color-text-brand)" id="maskObjFeatherVal">35%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskObjFeather" min="0" max="100" value="35" style="--pct:35%">
              </div>
            </div>

            {{-- Kontrol Khusus Brush --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskBrushControls" style="background:var(--color-bg-subtle)">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="m-mode-tabs p-1">
                  <button type="button" class="m-mode-tab py-1 px-3 is-active" style="font-size:12px" data-brush-mode="add">Tambah</button>
                  <button type="button" class="m-mode-tab py-1 px-3" style="font-size:12px" data-brush-mode="erase">Hapus</button>
                </div>
                <button type="button" class="btn btn-link p-0 text-decoration-none small fw-semibold" id="btnClearMaskStrokes" style="font-size:12px; color:var(--color-status-error)">Bersihkan</button>
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Ukuran brush</span>
                  <span style="color:var(--color-text-brand)" id="maskBrushSizeVal">22%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskBrushSize" min="5" max="100" value="22" style="--pct:18%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan tepi</span>
                  <span style="color:var(--color-text-brand)" id="maskBrushFeatherVal">55%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskBrushFeather" min="0" max="100" value="55" style="--pct:55%">
              </div>
            </div>

            {{-- Kontrol Khusus Gradien Radial --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskRadialControls" style="background:var(--color-bg-subtle)">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="small" id="maskRadialPrompt" style="font-size:12px; color:var(--color-text-secondary)">
                  Klik dan seret langsung di atas foto untuk membentuk Gradien Radial.
                </div>
                <button type="button" class="btn btn-link p-0 text-decoration-none small fw-semibold flex-shrink-0 d-none" id="btnRedrawRadial" style="font-size:12px; color:var(--color-text-brand)">
                  Tarik ulang
                </button>
              </div>
              <div class="d-none flex-column gap-2" id="maskRadialSliders">
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Lebar (Horizontal)</span>
                    <span style="color:var(--color-text-brand)" id="maskRadialRxVal">30%</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskRadialRx" min="4" max="100" value="30" style="--pct:27%">
                </div>
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Tinggi (Vertikal)</span>
                    <span style="color:var(--color-text-brand)" id="maskRadialRyVal">22%</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskRadialRy" min="4" max="100" value="22" style="--pct:19%">
                </div>
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Rotasi (Sudut)</span>
                    <span style="color:var(--color-text-brand)" id="maskRadialAngleVal">0&deg;</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskRadialAngle" min="-180" max="180" value="0" style="--pct:50%">
                </div>
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Kelembutan tepi</span>
                    <span style="color:var(--color-text-brand)" id="maskRadialFeatherVal">55%</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskRadialFeather" min="0" max="100" value="55" style="--pct:55%">
                </div>
              </div>
            </div>

            {{-- Kontrol Khusus Gradien Linier --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskLinearControls" style="background:var(--color-bg-subtle)">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="small" id="maskLinearPrompt" style="font-size:12px; color:var(--color-text-secondary)">
                  Klik dan seret langsung di atas foto untuk menarik arah Gradien Linier.
                </div>
                <button type="button" class="btn btn-link p-0 text-decoration-none small fw-semibold flex-shrink-0 d-none" id="btnRedrawLinear" style="font-size:12px; color:var(--color-text-brand)">
                  Tarik ulang
                </button>
              </div>
              <div class="d-none flex-column gap-2" id="maskLinearSliders">
                <div class="m-ai-pos-pills">
                  <button type="button" class="m-ai-pos-btn" data-linear-angle="90">Atas (90&deg;)</button>
                  <button type="button" class="m-ai-pos-btn" data-linear-angle="270">Bawah (270&deg;)</button>
                  <button type="button" class="m-ai-pos-btn" data-linear-angle="0">Kiri (0&deg;)</button>
                  <button type="button" class="m-ai-pos-btn" data-linear-angle="180">Kanan (180&deg;)</button>
                </div>
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Rotasi (Sudut)</span>
                    <span style="color:var(--color-text-brand)" id="maskLinearAngleVal">90&deg;</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskLinearAngle" min="0" max="360" value="90" style="--pct:25%">
                </div>
                <div>
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Kelembutan transisi</span>
                    <span style="color:var(--color-text-brand)" id="maskLinearSpanVal">28%</span>
                  </div>
                  <input type="range" class="m-slider-range" id="maskLinearSpan" min="2" max="100" value="28" style="--pct:27%">
                </div>
              </div>
            </div>

            {{-- Kontrol Rentang Warna (Pipet) --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskColorRangeControls" style="background:var(--color-bg-subtle)">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="d-flex align-items-center gap-2">
                  <span class="m-color-swatch" id="maskColorSwatch"></span>
                  <div>
                    <div class="fw-semibold" style="font-size:12.5px">Warna sampel</div>
                    <div class="small" style="font-size:11.5px; color:var(--color-text-muted)" id="maskColorHex">#D27855</div>
                  </div>
                </div>
                <span class="small fw-semibold" style="font-size:11px; color:var(--color-text-brand)">Klik foto (Pipet)</span>
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Rentang / Toleransi</span>
                  <span style="color:var(--color-text-brand)" id="maskColorTolVal">38%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskColorTol" min="5" max="100" value="38" style="--pct:35%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan</span>
                  <span style="color:var(--color-text-brand)" id="maskColorFeatherVal">40%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskColorFeather" min="0" max="100" value="40" style="--pct:40%">
              </div>
            </div>

            {{-- Kontrol Rentang Luminans --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskLumRangeControls" style="background:var(--color-bg-subtle)">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="m-ai-pos-pills">
                  <button type="button" class="m-ai-pos-btn" data-lum-preset="0,38">Bayangan</button>
                  <button type="button" class="m-ai-pos-btn" data-lum-preset="30,70">Midtone</button>
                  <button type="button" class="m-ai-pos-btn" data-lum-preset="62,100">Sorotan</button>
                </div>
              </div>
              <div class="m-range-bar-track is-lum">
                <div class="m-range-bar-window" id="maskLumBarWindow" style="left:55%;width:45%"></div>
              </div>
              <div class="small" style="font-size:11.5px; color:var(--color-text-muted)">
                Klik foto untuk mengambil tingkat kecerahan tertentu.
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Batas gelap (Min)</span>
                  <span style="color:var(--color-text-brand)" id="maskLumMinVal">55%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskLumMin" min="0" max="100" value="55" style="--pct:55%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Batas terang (Max)</span>
                  <span style="color:var(--color-text-brand)" id="maskLumMaxVal">100%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskLumMax" min="0" max="100" value="100" style="--pct:100%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan</span>
                  <span style="color:var(--color-text-brand)" id="maskLumFeatherVal">35%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskLumFeather" min="0" max="100" value="35" style="--pct:35%">
              </div>
            </div>

            {{-- Kontrol Rentang Kedalaman --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskDepthRangeControls" style="background:var(--color-bg-subtle)">
              <div class="m-ai-pos-pills">
                <button type="button" class="m-ai-pos-btn" data-depth-preset="0,45">Depan (Dekat)</button>
                <button type="button" class="m-ai-pos-btn" data-depth-preset="28,72">Tengah</button>
                <button type="button" class="m-ai-pos-btn" data-depth-preset="55,100">Belakang (Jauh)</button>
              </div>
              <div class="m-range-bar-track is-depth">
                <div class="m-range-bar-window" id="maskDepthBarWindow" style="left:0%;width:48%"></div>
              </div>
              <div class="small" style="font-size:11.5px; color:var(--color-text-muted)">
                Klik area foto untuk memilih bidang kedalaman dekat/jauh.
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Jarak dekat (Min)</span>
                  <span style="color:var(--color-text-brand)" id="maskDepthMinVal">0%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskDepthMin" min="0" max="100" value="0" style="--pct:0%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Jarak jauh (Max)</span>
                  <span style="color:var(--color-text-brand)" id="maskDepthMaxVal">48%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskDepthMax" min="0" max="100" value="48" style="--pct:48%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan</span>
                  <span style="color:var(--color-text-brand)" id="maskDepthFeatherVal">45%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskDepthFeather" min="0" max="100" value="45" style="--pct:45%">
              </div>
            </div>

            {{-- Kontrol Orang (Seluruh Orang / Kulit / Wajah) --}}
            <div class="p-3 rounded-4 d-none flex-column gap-2" id="maskPeopleControls" style="background:var(--color-bg-subtle)">
              <div class="small fw-semibold" style="font-size:12px; color:var(--color-text-secondary)">Bagian yang dipilih</div>
              <div class="m-ai-pos-pills">
                <button type="button" class="m-ai-pos-btn is-active" data-people-part="all">Seluruh Orang</button>
                <button type="button" class="m-ai-pos-btn" data-people-part="skin">Kulit</button>
                <button type="button" class="m-ai-pos-btn" data-people-part="face">Wajah</button>
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Sensitivitas</span>
                  <span style="color:var(--color-text-brand)" id="maskPeopleSensVal">55%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskPeopleSens" min="5" max="100" value="55" style="--pct:53%">
              </div>
              <div>
                <div class="d-flex justify-content-between small fw-semibold mb-1">
                  <span>Kelembutan tepi</span>
                  <span style="color:var(--color-text-brand)" id="maskPeopleFeatherVal">40%</span>
                </div>
                <input type="range" class="m-slider-range" id="maskPeopleFeather" min="0" max="100" value="40" style="--pct:40%">
              </div>
            </div>

            {{-- Slider Lokal Masking (-100..+100 & Blur 0..100) --}}
            <div>
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="fw-bold" style="font-size:13.5px">Adjustment area masking</span>
                <span class="small" style="font-size:11.5px; color:var(--color-text-muted)">Hingga &plusmn;100</span>
              </div>
              <div class="d-flex flex-column gap-2" id="maskSlidersWrap"></div>
            </div>
          </div>
        </div>

        <div class="m-panel-footer">
          <div class="m-panel-footer-row">
            <button type="button" class="m-btn m-btn-ghost m-btn-sm" id="btnResetMaskAdj">
              <x-icon name="reset" :size="14" />
              <span>Reset mask</span>
            </button>
            <button type="button" class="m-btn m-btn-secondary m-btn-md flex-fill" data-save-draft>
              <x-icon name="bookmark" :size="15" />
              <span>Simpan ke Draft</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  </div>
</div>

{{-- ==================== MODAL 1: UNGGAH FOTO ==================== --}}
<div class="m-modal-backdrop" id="modalUpload" role="dialog" aria-modal="true" aria-labelledby="modalUploadTitle">
  <div class="m-modal is-md">
    <div class="d-flex align-items-start justify-content-between gap-3">
      <div>
        <h2 class="h4 fw-bold mb-1" id="modalUploadTitle">Unggah foto untuk diedit</h2>
        <p class="small mb-0" style="color:var(--color-text-secondary)">Pilih foto dari perangkatmu untuk mulai mengedit.</p>
      </div>
      <button type="button" class="m-icon-btn is-ghost" data-close-modal aria-label="Tutup">
        <x-icon name="x" :size="18" />
      </button>
    </div>

    <div class="d-none align-items-center gap-2 px-3 py-2 rounded-3 small fw-semibold" id="uploadContextBanner" style="background:var(--color-bg-brand-soft); color:var(--color-text-primary)">
      <x-icon name="sparkles" :size="15" style="color:var(--color-text-brand)" />
      <span id="uploadContextText"></span>
    </div>

    <div class="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-pill small fw-semibold" style="background:var(--color-status-success-soft); color:var(--color-status-success); width:fit-content">
      <x-icon name="shield" :size="15" />
      <span>Foto diproses langsung di browser &middot; foto aslimu tidak pernah berubah</span>
    </div>

    <div class="m-dropzone" id="dropzone" tabindex="0" role="button" aria-label="Seret foto atau klik untuk memilih">
      <span class="m-feature-icon"><x-icon name="upload" :size="24" /></span>
      <div class="fw-bold" style="font-size:16px">Seret foto ke sini, atau klik untuk memilih</div>
      <div class="small" style="color:var(--color-text-secondary)">Format JPG, PNG, atau WebP &middot; Maksimal 5 MB</div>
      <button type="button" class="m-btn m-btn-primary m-btn-md mt-2" id="btnPickFile">
        <x-icon name="upload" :size="16" />
        <span>Pilih dari perangkat</span>
      </button>
      <input type="file" id="file" accept="image/jpeg,image/png,image/webp" hidden>
    </div>
  </div>
</div>

{{-- ==================== MODAL 2: PILIH MODE EDIT ==================== --}}
<div class="m-modal-backdrop" id="modalModePick" role="dialog" aria-modal="true" aria-labelledby="modalModePickTitle">
  <div class="m-modal">
    <div class="d-flex align-items-start justify-content-between gap-3">
      <div class="d-flex flex-column gap-2">
        <div class="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill small fw-semibold" style="background:var(--color-status-success-soft); color:var(--color-status-success); width:fit-content">
          <x-icon name="check" :size="15" />
          <span><span id="modePickFileName">foto.jpg</span> berhasil diunggah</span>
        </div>
        <h2 class="h4 fw-bold mb-0" id="modalModePickTitle">Mau mulai edit dengan cara apa?</h2>
        <p class="small mb-0" style="color:var(--color-text-secondary)">Kamu bisa berpindah antar mode kapan saja tanpa kehilangan hasil edit.</p>
      </div>
      <button type="button" class="m-icon-btn is-ghost" data-close-modal aria-label="Tutup">
        <x-icon name="x" :size="18" />
      </button>
    </div>

    <div class="m-mode-pick-grid">
      <button type="button" class="m-mode-pick-card is-selected" data-pick-mode="otomatis">
        <span class="m-mode-pick-num">1</span>
        <div class="fw-bold" style="font-size:16px">Otomatis</div>
        <p class="small mb-0" style="color:var(--color-text-secondary); line-height:1.5">
          Satu tap beres. AI memperbaiki cahaya &amp; warna secara natural dan transparan.
        </p>
      </button>

      <button type="button" class="m-mode-pick-card" data-pick-mode="mood">
        <span class="m-mode-pick-num">2</span>
        <div class="fw-bold" style="font-size:16px">Pilih Mood</div>
        <p class="small mb-0" style="color:var(--color-text-secondary); line-height:1.5">
          Pilih suasana seperti Cozy, Sinematik, atau Dreamy lalu atur intensitasnya.
        </p>
      </button>

      <button type="button" class="m-mode-pick-card" data-pick-mode="manual">
        <span class="m-mode-pick-num">3</span>
        <div class="fw-bold" style="font-size:16px">Atur Manual</div>
        <p class="small mb-0" style="color:var(--color-text-secondary); line-height:1.5">
          11 slider bahasa sehari-hari dengan penjelasan fungsi di setiap geseran.
        </p>
      </button>
    </div>

    <div class="d-flex justify-content-between align-items-center gap-2 pt-2">
      <button type="button" class="m-btn m-btn-secondary m-btn-md" id="btnChangePhotoFromPick">
        <x-icon name="arrow-left" :size="16" />
        <span>Ganti foto</span>
      </button>
      <button type="button" class="m-btn m-btn-primary m-btn-lg" id="btnConfirmModePick">
        <span>Lanjut edit</span>
        <x-icon name="arrow-right" :size="17" />
      </button>
    </div>
  </div>
</div>

{{-- ==================== MODAL 3: EKSPOR FOTO & RESEP ==================== --}}
<div class="m-modal-backdrop" id="modalExport" role="dialog" aria-modal="true" aria-labelledby="modalExportTitle">
  <div class="m-modal is-md">
    <div class="d-flex align-items-start justify-content-between gap-3">
      <div>
        <h2 class="h4 fw-bold mb-1" id="modalExportTitle">Ekspor foto &amp; resep</h2>
        <p class="small mb-0" style="color:var(--color-text-secondary)">Foto dirender resolusi penuh langsung di browsermu.</p>
      </div>
      <button type="button" class="m-icon-btn is-ghost" data-close-modal aria-label="Tutup">
        <x-icon name="x" :size="18" />
      </button>
    </div>

    <div class="d-flex align-items-center gap-3 p-3 rounded-4" style="background:var(--color-bg-subtle)">
      <img id="exportThumb" src="" alt="Pratinjau ekspor" style="width:78px;height:60px;object-fit:cover;border-radius:10px;background:var(--color-bg-muted)">
      <div class="min-w-0">
        <div class="fw-bold text-truncate" id="exportFileLabel">pantai-sore-moodly.jpg</div>
        <div class="small" style="color:var(--color-text-secondary)" id="exportMetaLabel">Menghitung resolusi...</div>
      </div>
    </div>

    <div>
      <div class="small fw-bold mb-2">Format file</div>
      <div class="m-format-grid">
        <button type="button" class="m-format-btn is-active" data-export-fmt="image/jpeg" data-export-ext="jpg">
          <div class="fw-bold" style="font-size:14px">JPG</div>
          <div style="font-size:11.5px; opacity:0.8">Ringan &amp; cepat</div>
        </button>
        <button type="button" class="m-format-btn" data-export-fmt="image/png" data-export-ext="png">
          <div class="fw-bold" style="font-size:14px">PNG</div>
          <div style="font-size:11.5px; opacity:0.8">Tanpa kompresi</div>
        </button>
        <button type="button" class="m-format-btn" data-export-fmt="image/webp" data-export-ext="webp">
          <div class="fw-bold" style="font-size:14px">WebP</div>
          <div style="font-size:11.5px; opacity:0.8">Modern &amp; hemat</div>
        </button>
      </div>
    </div>

    <div id="exportQualityWrap">
      <div class="d-flex justify-content-between align-items-center mb-2 small fw-semibold">
        <span>Kualitas gambar</span>
        <span style="color:var(--color-text-brand)" id="exportQualityVal">90%</span>
      </div>
      <input type="range" class="m-slider-range" id="exportQuality" min="50" max="100" value="90" style="--pct:80%">
    </div>

    <label class="m-recipe-toggle is-checked" id="exportRecipeToggle">
      <input type="checkbox" class="form-check-input m-0" id="exportIncludeRecipe" checked>
      <span class="m-ai-avatar"><x-icon name="file-text" :size="16" /></span>
      <div>
        <div class="fw-bold" style="font-size:14px">Sertakan kartu Resep Edit (PDF)</div>
        <div class="small" style="color:var(--color-text-secondary)">Unduh ringkasan setiap perubahan cahaya, warna, dan efek AI.</div>
      </div>
    </label>

    @auth
      <div class="d-flex align-items-center gap-2 px-3 py-2 rounded-3 small fw-semibold" style="background:var(--color-status-success-soft); color:var(--color-status-success)">
        <x-icon name="check" :size="15" />
        <span>Setelah diekspor, foto &amp; hasil edit otomatis masuk ke Draft Foto Saya.</span>
      </div>
    @else
      <div class="d-flex align-items-center gap-2 px-3 py-2 rounded-3 small" style="background:var(--color-bg-brand-soft); color:var(--color-text-primary)">
        <x-icon name="info" :size="15" style="color:var(--color-text-brand)" />
        <span>Masuk akun dulu agar setiap foto yang diekspor otomatis masuk ke Draft Foto Saya.</span>
      </div>
    @endauth

    <div class="d-flex justify-content-end gap-2 pt-1">
      <button type="button" class="m-btn m-btn-secondary m-btn-md" data-close-modal>Batal</button>
      <button type="button" class="m-btn m-btn-primary m-btn-md" id="btnConfirmExport">
        <x-icon name="download" :size="16" />
        <span id="exportCtaLabel">Unduh Foto &amp; Resep</span>
      </button>
    </div>
  </div>
</div>

{{-- ==================== MODAL 4: SIMPAN PRESET ==================== --}}
<div class="m-modal-backdrop" id="modalSavePreset" role="dialog" aria-modal="true" aria-labelledby="modalSavePresetTitle">
  <div class="m-modal is-sm">
    <div class="d-flex align-items-start justify-content-between gap-3">
      <div>
        <h2 class="h4 fw-bold mb-1" id="modalSavePresetTitle">Simpan sebagai Preset</h2>
        <p class="small mb-0" style="color:var(--color-text-secondary)">Pakai ulang kombinasi slider ini di foto lain cukup sekali klik.</p>
      </div>
      <button type="button" class="m-icon-btn is-ghost" data-close-modal aria-label="Tutup">
        <x-icon name="x" :size="18" />
      </button>
    </div>

    <div class="m-field mb-0">
      <label for="presetNameInput">Nama preset</label>
      <input type="text" id="presetNameInput" class="m-input" maxlength="50" placeholder="Mis. Kopi Soreku, Film Senja...">
      <div class="m-field-error d-none" id="presetNameError">
        <x-icon name="alert-circle" :size="14" />
        <span id="presetNameErrorText">Masukkan nama preset terlebih dahulu.</span>
      </div>
    </div>

    <div class="p-3 rounded-4" style="background:var(--color-bg-subtle)">
      <div class="small fw-bold mb-2">Resep yang disimpan</div>
      <div class="d-flex flex-wrap gap-2" id="presetRecipePreview"></div>
    </div>

    <div class="d-flex justify-content-end gap-2 pt-1">
      <button type="button" class="m-btn m-btn-secondary m-btn-md" data-close-modal>Batal</button>
      <button type="button" class="m-btn m-btn-primary m-btn-md" id="btnConfirmSavePreset">
        <x-icon name="bookmark" :size="15" />
        <span>Simpan Preset</span>
      </button>
    </div>
  </div>
</div>

{{-- ==================== MODAL 5: MASUK UNTUK MENYIMPAN (GUEST) ==================== --}}
<div class="m-modal-backdrop" id="modalGuestSave" role="dialog" aria-modal="true" aria-labelledby="modalGuestSaveTitle">
  <div class="m-modal is-sm">
    <div class="d-flex align-items-start justify-content-between gap-3">
      <div>
        <span class="m-status-pill mb-2">Belum tersimpan &middot; kamu belum masuk</span>
        <h2 class="h4 fw-bold mb-1" id="modalGuestSaveTitle">Masuk untuk menyimpan draft &amp; preset</h2>
        <p class="small mb-0" style="color:var(--color-text-secondary)">Kamu tetap bisa mengedit dan mengekspor sebagai tamu tanpa akun.</p>
      </div>
      <button type="button" class="m-icon-btn is-ghost" data-close-modal aria-label="Tutup">
        <x-icon name="x" :size="18" />
      </button>
    </div>

    <div class="p-3 rounded-4 d-flex flex-column gap-2" style="background:var(--color-bg-subtle); font-size:13.5px">
      <div class="d-flex align-items-center gap-2">
        <x-icon name="check" :size="16" style="color:var(--color-status-success)" />
        <span>Lanjutkan edit kapan saja di <strong>Draft Foto Saya</strong></span>
      </div>
      <div class="d-flex align-items-center gap-2">
        <x-icon name="check" :size="16" style="color:var(--color-status-success)" />
        <span>Simpan kombinasi slider favorit di <strong>Preset Saya</strong></span>
      </div>
      <div class="d-flex align-items-center gap-2">
        <x-icon name="check" :size="16" style="color:var(--color-status-success)" />
        <span>Buka kembali riwayat edit &amp; kartu Resep PDF</span>
      </div>
    </div>

    <div class="d-flex flex-column gap-2">
      <a href="{{ route('login') }}" class="m-btn m-btn-primary m-btn-lg w-100" id="btnGuestGoLogin">
        <span>Masuk untuk menyimpan</span>
        <x-icon name="arrow-right" :size="17" />
      </a>
      <a href="{{ route('register') }}" class="m-btn m-btn-secondary m-btn-md w-100" id="btnGuestGoRegister">
        <span>Daftar akun baru</span>
      </a>
      <button type="button" class="m-btn m-btn-ghost m-btn-sm w-100 mt-1" id="btnGuestExportAnyway" style="color:var(--color-text-secondary)">
        Nanti saja, ekspor tanpa menyimpan
      </button>
    </div>
  </div>
</div>

<script>
  window.MOODLY = {!! json_encode($moodlyPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) !!};
</script>
@endsection
