@extends('layouts.app')
@section('title', 'Draft Foto Saya')

@section('content')
<div class="m-container py-5" data-bulk-scope="draft">
  <div class="m-page-head">
    <div>
      <h1 class="m-page-title">Draft foto saya</h1>
      <p class="mb-0" style="color:var(--color-text-secondary)">
        Lanjutkan edit dari terakhir kamu tinggalkan. Foto asli tidak pernah berubah.
      </p>
    </div>
    <div class="d-flex flex-wrap gap-2">
      @if($photos->isNotEmpty())
        <button type="button" class="m-btn m-btn-secondary m-btn-md" data-bulk-toggle>
          <x-icon name="trash" :size="15" />
          <span>Pilih &amp; Hapus</span>
        </button>
      @endif
      <a href="{{ route('history') }}" class="m-btn m-btn-secondary m-btn-md">
        <x-icon name="file-text" :size="16" />
        <span>Riwayat Tabel</span>
      </a>
      <a href="{{ route('editor', ['upload' => 1]) }}" class="m-btn m-btn-primary m-btn-md">
        <x-icon name="upload" :size="16" />
        <span>Unggah foto</span>
      </a>
    </div>
  </div>

  @if($photos->isNotEmpty())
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
        <form method="POST" action="{{ route('gallery.bulkDestroy') }}" data-bulk-form data-bulk-noun="draft foto">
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

  <div class="d-flex flex-wrap gap-2 mb-4" id="draftFilters">
    <button type="button" class="m-filter-chip {{ empty($activeFilter) ? 'is-active' : '' }}" data-filter="all">Semua ({{ $photos->count() }})</button>
    <button type="button" class="m-filter-chip {{ ($activeFilter ?? '') === 'otomatis' ? 'is-active' : '' }}" data-filter="otomatis">Otomatis</button>
    <button type="button" class="m-filter-chip {{ ($activeFilter ?? '') === 'mood' ? 'is-active' : '' }}" data-filter="mood">Mood</button>
    <button type="button" class="m-filter-chip {{ ($activeFilter ?? '') === 'manual' ? 'is-active' : '' }}" data-filter="manual">Manual</button>
  </div>

  @if($photos->isEmpty())
    <div class="m-empty-state">
      <span class="m-feature-icon"><x-icon name="image" :size="26" /></span>
      <h2 class="h5 fw-bold mb-0">Belum ada draft foto tersimpan</h2>
      <p class="small mb-2" style="color:var(--color-text-secondary); max-width:380px">
        Unggah foto pertamamu di editor, lalu klik <strong>Simpan ke Draft</strong> atau <strong>Ekspor</strong> agar otomatis tersimpan di sini.
      </p>
      <a href="{{ route('editor', ['upload' => 1]) }}" class="m-btn m-btn-primary m-btn-md">
        <span>Unggah foto pertama</span>
        <x-icon name="upload" :size="16" />
      </a>
    </div>
  @else
    <div class="m-card-grid-4" id="draftGrid">
      @foreach($photos as $p)
        <article class="m-draft-card" data-mode="{{ $p->mode }}" data-bulk-card>
          <label class="m-select-check" title="Pilih draft {{ $p->original_name }}">
            <input type="checkbox" value="{{ $p->id }}" data-bulk-check aria-label="Pilih {{ $p->original_name }}">
          </label>
          <a href="{{ route('editor.open', $p) }}" class="m-draft-thumb">
            <img src="{{ route('gallery.preview', $p) }}" alt="{{ $p->original_name }}" loading="lazy">
          </a>
          <div class="m-draft-body">
            <div class="d-flex align-items-start justify-content-between gap-2">
              <a href="{{ route('editor.open', $p) }}" class="fw-bold text-decoration-none text-truncate" style="color:var(--color-text-primary); font-size:15px">
                {{ $p->original_name }}
              </a>
              <div class="dropdown">
                <button class="m-icon-btn is-ghost" style="width:28px;height:28px" type="button" data-bs-toggle="dropdown" aria-label="Menu draft">
                  <x-icon name="more-vertical" :size="16" />
                </button>
                <ul class="dropdown-menu dropdown-menu-end m-dropdown-menu">
                  <li><a class="dropdown-item" href="{{ route('editor.open', $p) }}"><x-icon name="sliders" :size="15" /> Lanjutkan di Editor</a></li>
                  <li><a class="dropdown-item" href="{{ route('gallery.show', $p) }}"><x-icon name="eye" :size="15" /> Detail &amp; Resep</a></li>
                  <li><a class="dropdown-item" href="{{ route('gallery.recipe', $p) }}"><x-icon name="file-text" :size="15" /> Unduh Resep PDF</a></li>
                  <li><hr class="dropdown-divider"></li>
                  <li>
                    <form method="POST" action="{{ route('gallery.destroy', $p) }}"
                          data-confirm="Hapus draft “{{ $p->original_name }}”?"
                          data-text="Draft foto ini akan dihapus dari daftar Draft Foto Saya.">
                      @csrf @method('DELETE')
                      <button type="submit" class="dropdown-item text-danger"><x-icon name="trash" :size="15" /> Hapus draft</button>
                    </form>
                  </li>
                </ul>
              </div>
            </div>
            <div class="d-flex align-items-center gap-2">
              <span class="m-mode-badge">{{ $p->mode_label }}</span>
              <span class="small" style="font-size:12px; color:var(--color-text-muted)">{{ $p->updated_at->diffForHumans() }}</span>
            </div>
            <div class="d-flex align-items-center gap-2 mt-auto pt-1">
              <a href="{{ route('editor.open', $p) }}" class="m-btn m-btn-secondary m-btn-sm flex-fill">Lanjutkan</a>
              <form method="POST" action="{{ route('gallery.destroy', $p) }}"
                    data-confirm="Hapus draft “{{ $p->original_name }}”?"
                    data-text="Draft foto ini akan dihapus dari daftar Draft Foto Saya.">
                @csrf @method('DELETE')
                <button type="submit" class="m-btn m-btn-danger-soft m-btn-sm px-2" title="Hapus draft {{ $p->original_name }}" aria-label="Hapus draft {{ $p->original_name }}">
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
