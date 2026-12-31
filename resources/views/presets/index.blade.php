@extends('layouts.app')
@section('title', 'Preset Saya')

@section('content')
<div class="m-container py-5" data-bulk-scope="preset">
  <div class="m-page-head">
    <div>
      <h1 class="m-page-title">Preset saya</h1>
      <p class="mb-0" style="color:var(--color-text-secondary)">
        Kumpulan resep slider pribadimu. Klik untuk langsung diterapkan pada foto baru.
      </p>
    </div>
    <div class="d-flex flex-wrap gap-2">
      @if($presets->isNotEmpty())
        <button type="button" class="m-btn m-btn-secondary m-btn-md" data-bulk-toggle>
          <x-icon name="trash" :size="15" />
          <span>Pilih &amp; Hapus</span>
        </button>
      @endif
      <a href="{{ route('editor', ['mode' => 'manual']) }}" class="m-btn m-btn-primary m-btn-md">
        <x-icon name="sliders" :size="16" />
        <span>Buat preset baru</span>
      </a>
    </div>
  </div>

  @if($presets->isNotEmpty())
    <div class="m-bulk-bar" data-bulk-bar>
      <div class="d-flex align-items-center gap-3">
        <label class="d-inline-flex align-items-center gap-2 fw-semibold small" style="cursor:pointer">
          <input type="checkbox" class="form-check-input m-0" data-bulk-all>
          <span>Pilih semua</span>
        </label>
        <span class="small fw-bold" style="color:var(--color-text-brand)" data-bulk-count>0 dipilih</span>
      </div>
      <div class="d-flex align-items-center gap-2">
        <button type="button" class="m-btn m-btn-ghost m-btn-sm" data-bulk-cancel>Batal</button>
        <form method="POST" action="{{ route('presets.bulkDestroy') }}" data-bulk-form data-bulk-noun="preset">
          @csrf @method('DELETE')
          <div data-bulk-inputs></div>
          <button type="submit" class="m-btn m-btn-danger-soft m-btn-sm" data-bulk-submit disabled>
            <x-icon name="trash" :size="15" />
            <span>Hapus terpilih</span>
          </button>
        </form>
      </div>
    </div>
  @endif

  @if($presets->isEmpty())
    <div class="m-empty-state">
      <span class="m-feature-icon"><x-icon name="bookmark" :size="26" /></span>
      <h2 class="h5 fw-bold mb-0">Belum ada preset pribadi</h2>
      <p class="small mb-2" style="color:var(--color-text-secondary); max-width:400px">
        Buka <strong>Editor Manual</strong>, atur slider favoritmu, lalu klik <strong>Simpan preset</strong> agar bisa dipakai ulang satu klik.
      </p>
      <a href="{{ route('editor', ['mode' => 'manual']) }}" class="m-btn m-btn-primary m-btn-md">
        <span>Buat preset pertama</span>
        <x-icon name="arrow-right" :size="16" />
      </a>
    </div>
  @else
    @php $artCycle = ['cozy', 'sinematik', 'dreamy', 'segar', 'retro', 'moody']; @endphp
    <div class="m-card-grid-4">
      @foreach($presets as $idx => $preset)
        @php
          $activeSliders = collect($preset->adjustments ?? [])->filter(fn ($v) => (int) $v !== 0);
          $artMood = $preset->baseMood?->slug ?? $artCycle[$idx % count($artCycle)];
        @endphp
        <article class="m-draft-card" data-bulk-card>
          <label class="m-select-check" title="Pilih preset {{ $preset->name }}">
            <input type="checkbox" value="{{ $preset->id }}" data-bulk-check aria-label="Pilih preset {{ $preset->name }}">
          </label>
          <div class="m-draft-thumb" style="height:150px">
            <x-mood-art :mood="$artMood" />
          </div>
          <div class="m-draft-body">
            <div class="d-flex align-items-start justify-content-between gap-2">
              <div class="min-w-0">
                <div class="fw-bold text-truncate" style="font-size:17px">{{ $preset->name }}</div>
                <div class="small" style="font-size:12px; color:var(--color-text-secondary)">
                  {{ $activeSliders->count() }} slider aktif
                  @if($preset->baseMood) &middot; Basis {{ $preset->baseMood->name }} @endif
                  &middot; {{ $preset->created_at->diffForHumans() }}
                </div>
              </div>
              <div class="dropdown">
                <button class="m-icon-btn is-ghost" style="width:28px;height:28px" type="button" data-bs-toggle="dropdown" aria-label="Menu preset">
                  <x-icon name="more-vertical" :size="16" />
                </button>
                <ul class="dropdown-menu dropdown-menu-end m-dropdown-menu">
                  <li>
                    <a class="dropdown-item" href="{{ route('editor', ['mode' => 'manual', 'preset' => $preset->id]) }}">
                      <x-icon name="sliders" :size="15" /> Pakai di Editor
                    </a>
                  </li>
                  <li><hr class="dropdown-divider"></li>
                  <li>
                    <form method="POST" action="{{ route('presets.destroy', $preset) }}"
                          data-confirm="Hapus preset “{{ $preset->name }}”?"
                          data-text="Preset ini akan dihapus dari akunmu.">
                      @csrf @method('DELETE')
                      <button type="submit" class="dropdown-item text-danger"><x-icon name="trash" :size="15" /> Hapus preset</button>
                    </form>
                  </li>
                </ul>
              </div>
            </div>

            <div class="d-flex flex-wrap gap-1">
              @foreach($activeSliders->take(4) as $k => $v)
                <span class="m-change-tag">
                  <span class="m-change-tag-name">{{ $sliders[$k]['label'] ?? $k }}</span>
                  <span class="m-change-tag-val">{{ $v > 0 ? '+'.$v : $v }}</span>
                </span>
              @endforeach
            </div>

            <div class="d-flex align-items-center gap-2 mt-auto pt-1">
              <a href="{{ route('editor', ['mode' => 'manual', 'preset' => $preset->id]) }}"
                 class="m-btn m-btn-secondary m-btn-sm flex-fill">
                Pakai di Editor
              </a>
              <form method="POST" action="{{ route('presets.destroy', $preset) }}"
                    data-confirm="Hapus preset “{{ $preset->name }}”?"
                    data-text="Preset ini akan dihapus dari akunmu.">
                @csrf @method('DELETE')
                <button type="submit" class="m-btn m-btn-danger-soft m-btn-sm px-2" title="Hapus preset {{ $preset->name }}" aria-label="Hapus preset {{ $preset->name }}">
                  <x-icon name="trash" :size="15" />
                </button>
              </form>
            </div>
          </div>
        </article>
      @endforeach
    </div>
  @endif
</div>
@endsection
