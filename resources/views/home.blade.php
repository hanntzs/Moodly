@extends('layouts.app')
@section('title', 'Moodly')

@section('content')
{{-- ==================== HERO ==================== --}}
<section class="m-hero">
  <div class="m-container m-hero-grid">
    <div>
      <div class="m-eyebrow">
        <x-icon name="sparkles" :size="16" />
        <span>Editor foto tanpa istilah teknis</span>
      </div>

      <h1 class="m-hero-h1">
        Foto bagus, tinggal pilih <em>rasanya</em>.
      </h1>

      <p class="m-hero-lead">
        Moodly mengganti istilah seperti exposure dan highlights dengan bahasa sehari-hari. Pilih satu tap otomatis, pilih suasana, atau atur detailnya sendiri.
      </p>

      <div class="m-hero-ctas">
        <a href="{{ route('editor', ['upload' => 1]) }}" class="m-btn m-btn-primary m-btn-lg">
          <span>Unggah Foto</span>
          <x-icon name="upload" :size="18" />
        </a>
        <a href="#cara-kerja" class="m-btn m-btn-secondary m-btn-lg">
          <span>Lihat cara kerja</span>
        </a>
      </div>

      <div class="m-hero-trust">
        <x-icon name="lock" :size="15" />
        <span>Gratis &middot; Bisa dicoba tanpa login &middot; Foto diproses di browser</span>
      </div>
    </div>

    <div class="m-preview-wrap">
      <div class="m-preview-card" id="heroPreviewCard">
        <div class="m-preview-topbar">
          <div class="m-window-dots">
            <span class="m-window-dot"></span>
            <span class="m-window-dot"></span>
            <span class="m-window-dot"></span>
            <span class="ms-1">pantai-sore.jpg</span>
          </div>
          <div class="m-status-pill">
            <x-icon name="sparkles" :size="14" />
            <span>Otomatis diterapkan</span>
          </div>
        </div>

        <div class="m-ba-stage" id="heroBaStage" style="--split:50%">
          {{-- After layers (switched by mood chip + intensity) --}}
          <div class="m-ba-layer" id="heroAfterBase">
            <x-mood-art mood="original" />
          </div>
          <div class="m-ba-layer" id="heroAfterMood" style="opacity:0.75">
            <div data-hero-mood="cozy" class="w-100 h-100"><x-mood-art mood="cozy" /></div>
            <div data-hero-mood="sinematik" class="w-100 h-100 d-none"><x-mood-art mood="sinematik" /></div>
            <div data-hero-mood="dreamy" class="w-100 h-100 d-none"><x-mood-art mood="dreamy" /></div>
          </div>
          {{-- Before layer clipped --}}
          <div class="m-ba-layer m-ba-before">
            <x-mood-art mood="original" />
          </div>
          <div class="m-ba-divider"></div>
          <div class="m-ba-handle" aria-hidden="true">&lsaquo;&rsaquo;</div>
          <span class="m-ba-label is-left">Sebelum</span>
          <span class="m-ba-label is-right" id="heroAfterLabel">Sesudah &middot; Cozy</span>
        </div>

        <div class="m-preview-mood-row">
          <span class="small fw-semibold" style="color:var(--color-text-secondary)">Saran mood:</span>
          <button type="button" class="m-mood-chip is-selected" data-hero-chip="cozy" data-label="Cozy">
            <span class="m-mood-dot" style="background:var(--mood-cozy)"></span> Cozy
          </button>
          <button type="button" class="m-mood-chip" data-hero-chip="sinematik" data-label="Sinematik">
            <span class="m-mood-dot" style="background:var(--mood-sinematik)"></span> Sinematik
          </button>
          <button type="button" class="m-mood-chip" data-hero-chip="dreamy" data-label="Dreamy">
            <span class="m-mood-dot" style="background:var(--mood-dreamy)"></span> Dreamy
          </button>
          <a href="{{ route('editor', ['mode' => 'manual']) }}" class="m-btn m-btn-ghost m-btn-sm ms-auto">
            <span>Atur detail</span>
            <x-icon name="sliders" :size="16" />
          </a>
        </div>

        <div>
          <div class="d-flex justify-content-between align-items-center mb-2" style="font-size:14px; font-weight:600">
            <span>Intensitas mood</span>
            <span style="color:var(--color-text-brand)" id="heroIntensityVal">60%</span>
          </div>
          <input type="range" class="m-slider-range" id="heroIntensity" min="0" max="100" value="60" style="--pct:60%" aria-label="Intensitas mood pratinjau">
        </div>
      </div>

      <div class="m-auto-float">
        <div class="fw-semibold mb-2" style="font-size:13.5px">Yang diubah otomatis</div>
        <div class="d-flex flex-wrap gap-1">
          <span class="m-change-tag"><span class="m-change-tag-name">Terang</span><span class="m-change-tag-val">+12</span></span>
          <span class="m-change-tag"><span class="m-change-tag-name">Ketegasan</span><span class="m-change-tag-val">+8</span></span>
          <span class="m-change-tag"><span class="m-change-tag-name">Hangat</span><span class="m-change-tag-val">+6</span></span>
        </div>
      </div>
    </div>
  </div>
</section>

{{-- ==================== PROBLEM & TRANSLATIONS ==================== --}}
<section class="m-section">
  <div class="m-container m-problem-grid">
    <div class="d-flex flex-column gap-4">
      <div class="d-flex flex-column gap-3">
        <span class="moodly-overline">Masalahnya</span>
        <h2 class="m-h2 mb-0">
          Fotomu sudah bagus. Yang bikin malas itu <em class="display-accent">istilahnya</em>.
        </h2>
        <p class="m-body-l mb-0">
          Exposure, highlights, HSL&hellip; banyak orang berhenti mengedit karena istilahnya terasa asing. Moodly memakai kata yang kamu pakai sehari-hari.
        </p>
      </div>
      <div class="m-note-box">
        11 slider teknis, semuanya diberi nama yang langsung bisa dipahami.
      </div>
    </div>

    <div class="m-translate-list">
      @foreach([
        ['Exposure', 'Terang'],
        ['Contrast', 'Ketegasan'],
        ['Highlights', 'Area Paling Terang'],
        ['Shadows', 'Area Paling Gelap'],
        ['Temperature', 'Hangat-Dingin'],
        ['Vignette', 'Gelap di Tepi'],
      ] as [$jargon, $friendly])
      <div class="m-translate-row">
        <span class="m-translate-jargon">{{ $jargon }}</span>
        <x-icon name="arrow-right" :size="18" style="color:var(--color-text-muted)" />
        <span class="m-translate-pill">{{ $friendly }}</span>
      </div>
      @endforeach
    </div>
  </div>
</section>

{{-- ==================== THREE WAYS (#fitur) ==================== --}}
<section class="m-section m-section-subtle" id="fitur">
  <div class="m-container">
    <div class="text-center mx-auto mb-5" style="max-width:740px">
      <span class="moodly-overline d-block mb-3">Tiga lapisan interaksi</span>
      <h2 class="m-h2 mb-3">Mau seberapa repot? <em class="display-accent">Kamu yang pilih.</em></h2>
      <p class="m-body-l mb-0">Mulai dari satu tap sampai kontrol penuh. Panel detail baru muncul saat kamu memintanya.</p>
    </div>

    <div class="m-feature-grid">
      <a href="{{ route('editor', ['mode' => 'otomatis']) }}" class="m-feature-card">
        <span class="m-feature-icon"><x-icon name="sparkles" :size="26" /></span>
        <span class="moodly-overline">Lapisan 1 &middot; Paling cepat</span>
        <h3 class="h4 fw-bold mb-0">Otomatis</h3>
        <p class="mb-0" style="color:var(--color-text-secondary); line-height:1.6">
          Satu tap. Moodly membaca foto lalu merapikan pencahayaan, kontras, dan warna dengan batas yang tetap natural.
        </p>
        <div class="m-feature-divider"></div>
        <span class="small fw-medium" style="color:var(--color-text-secondary)">&plusmn;3 detik &middot; untuk yang paling malas</span>
      </a>

      <a href="{{ route('editor', ['mode' => 'mood']) }}" class="m-feature-card">
        <span class="m-feature-icon"><x-icon name="palette" :size="26" /></span>
        <span class="moodly-overline">Lapisan 2 &middot; Paling seru</span>
        <h3 class="h4 fw-bold mb-0">Mood</h3>
        <p class="mb-0" style="color:var(--color-text-secondary); line-height:1.6">
          Pilih suasana seperti Cozy, Sinematik, atau Dreamy, lalu atur kekuatannya dengan satu slider intensitas.
        </p>
        <div class="m-feature-divider"></div>
        <span class="small fw-medium" style="color:var(--color-text-secondary)">6 mood &middot; 1 slider &middot; preview langsung</span>
      </a>

      <a href="{{ route('editor', ['mode' => 'manual']) }}" class="m-feature-card">
        <span class="m-feature-icon"><x-icon name="sliders" :size="26" /></span>
        <span class="moodly-overline">Lapisan 3 &middot; Paling detail</span>
        <h3 class="h4 fw-bold mb-0">Manual</h3>
        <p class="mb-0" style="color:var(--color-text-secondary); line-height:1.6">
          Slider bernama ramah seperti Terang, Hangat-Dingin, dan Gelap di Tepi. Muncul hanya kalau kamu minta.
        </p>
        <div class="m-feature-divider"></div>
        <span class="small fw-medium" style="color:var(--color-text-secondary)">11 slider &middot; undo, redo, reset</span>
      </a>
    </div>
  </div>
</section>

{{-- ==================== MOODS (#mood) ==================== --}}
<section class="m-section" id="mood">
  <div class="m-container m-moods-layout">
    <div class="d-flex flex-column gap-4">
      <div class="d-flex flex-column gap-3">
        <span class="moodly-overline">Mode Mood</span>
        <h2 class="m-h2 mb-0">Enam rasa, <em class="display-accent">satu foto.</em></h2>
        <p class="m-body-l mb-0">
          Setiap mood adalah kumpulan nilai slider. Pilih satu, lihat hasilnya langsung, lalu geser intensitasnya.
        </p>
      </div>

      <div class="m-tip-box">
        <div class="fw-semibold mb-1" style="font-size:14px">Tidak bingung memilih</div>
        <div class="small" style="color:var(--color-text-secondary); line-height:1.5">
          Moodly hanya menyarankan 2&ndash;3 mood yang paling cocok dengan fotomu.
        </div>
      </div>

      <div>
        <a href="{{ route('editor', ['mode' => 'mood']) }}" class="m-btn m-btn-primary m-btn-lg">
          <span>Coba semua mood</span>
          <x-icon name="arrow-right" :size="18" />
        </a>
      </div>
    </div>

    <div class="m-mood-showcase-grid">
      @foreach($moods as $idx => $m)
      <a href="{{ route('editor', ['mode' => 'mood', 'mood' => $m->slug]) }}" class="m-mood-showcase-card {{ $idx === 0 ? 'is-selected' : '' }}">
        <div class="m-mood-showcase-media">
          <x-mood-art :mood="$m->slug" />
          @if($idx === 0)
            <span class="m-check-circle"><x-icon name="check" :size="15" /></span>
          @endif
        </div>
        <div class="px-1">
          <div class="d-flex align-items-center gap-2">
            <span class="m-mood-dot" style="background:{{ $m->color }}; width:10px; height:10px"></span>
            <span class="fw-bold" style="font-size:17px">{{ $m->name }}</span>
          </div>
          <div class="small mt-1" style="color:var(--color-text-secondary); line-height:1.5">{{ $m->description }}</div>
        </div>
      </a>
      @endforeach
    </div>
  </div>
</section>

{{-- ==================== HOW IT WORKS (#cara-kerja) ==================== --}}
<section class="m-section m-section-subtle" id="cara-kerja">
  <div class="m-container">
    <div class="text-center mx-auto mb-5" style="max-width:780px">
      <span class="moodly-overline d-block mb-3">Cara kerja</span>
      <h2 class="m-h2 mb-0">Dari unggah sampai unduh, <em class="display-accent">empat langkah.</em></h2>
    </div>

    <div class="m-steps-grid">
      @foreach([
        ['1', 'Unggah foto', 'Pilih foto dari galeri atau seret ke editor. Maksimal sekitar 5 MB.'],
        ['2', 'Moodly menganalisis', "Status 'Menganalisis foto…' muncul, lalu hasil otomatis langsung ditawarkan."],
        ['3', 'Pilih rasanya', "Terima hasil otomatis, pilih mood, atau klik 'Atur lebih detail'."],
        ['4', 'Bandingkan & unduh', 'Tahan tombol untuk melihat foto asli, lalu ekspor resolusi penuh.'],
      ] as [$num, $title, $desc])
      <div class="m-step-item">
        <span class="m-step-num">{{ $num }}</span>
        <div class="fw-bold" style="font-size:18px">{{ $title }}</div>
        <p class="small mb-0" style="color:var(--color-text-secondary); line-height:1.55">{{ $desc }}</p>
      </div>
      @endforeach
    </div>
  </div>
</section>
@endsection
