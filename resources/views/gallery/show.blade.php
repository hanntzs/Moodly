@extends('layouts.app')
@section('title', $photo->original_name)

@section('content')
<div class="m-container py-5">
  <div class="m-page-head">
    <div>
      <a href="{{ route('gallery.index') }}" class="small fw-semibold text-decoration-none d-inline-flex align-items-center gap-1 mb-2" style="color:var(--color-text-brand)">
        <x-icon name="arrow-left" :size="15" /> Kembali ke Draft Foto Saya
      </a>
      <h1 class="m-page-title">{{ $photo->original_name }}</h1>
      <p class="small mb-0" style="color:var(--color-text-secondary)">
        {{ $photo->width }}&times;{{ $photo->height }} px &middot; {{ number_format($photo->size / 1024, 0) }} KB &middot; {{ $photo->mime_type }} &middot; Foto asli tetap utuh
      </p>
    </div>
    <div class="d-flex flex-wrap gap-2">
      <a href="{{ route('editor.open', $photo) }}" class="m-btn m-btn-primary m-btn-md">
        <x-icon name="sliders" :size="16" /> <span>Edit lagi</span>
      </a>
      <a href="{{ route('gallery.recipe', $photo) }}" class="m-btn m-btn-secondary m-btn-md">
        <x-icon name="file-text" :size="16" /> <span>Unduh Resep PDF</span>
      </a>
      <form method="POST" action="{{ route('gallery.destroy', $photo) }}"
            data-confirm="Hapus “{{ $photo->original_name }}”?"
            data-text="Draft foto ini akan dihapus dari daftar Draft Foto Saya.">
        @csrf @method('DELETE')
        <button class="m-btn m-btn-danger-soft m-btn-md" type="submit">
          <x-icon name="trash" :size="16" /> <span>Hapus</span>
        </button>
      </form>
    </div>
  </div>

  <div class="row g-4">
    <div class="col-lg-6">
      <div class="m-draft-card">
        <img src="{{ route('gallery.original', $photo) }}" class="w-100" style="max-height:360px;object-fit:cover" alt="Foto asli">
        <div class="p-3 small d-flex align-items-center gap-2" style="color:var(--color-text-secondary)">
          <x-icon name="lock" :size="14" /> <span>Sebelum &middot; Foto asli (non-destruktif)</span>
        </div>
      </div>
    </div>

    <div class="col-lg-6">
      <div class="m-draft-card">
        <img src="{{ route('gallery.preview', $photo) }}" class="w-100" style="max-height:360px;object-fit:cover" alt="Pratinjau hasil">
        <div class="p-3 small d-flex align-items-center justify-content-between" style="color:var(--color-text-secondary)">
          <span>Sesudah &middot; Hasil terakhir ({{ $photo->updated_at->format('d M Y, H:i') }})</span>
          <span class="m-mode-badge">{{ $photo->mode_label }}@if($photo->mode === 'mood' && $photo->mood_intensity !== null) · {{ $photo->mood_intensity }}%@endif</span>
        </div>
      </div>
    </div>
  </div>

  <div class="m-draft-card p-4 mt-4">
    <h2 class="h5 fw-bold mb-3">Resep penyesuaian aktif</h2>
    @php
      $active = collect($photo->adjustments ?? [])->filter(fn ($v) => (int) $v !== 0);
      $ai = $photo->ai_analysis ?? [];
    @endphp

    @if(!empty($ai['diagnosis']))
      <div class="m-note-box mb-3">
        <strong>Analisis AI:</strong> {{ $ai['diagnosis'] }}
      </div>
    @endif

    <div class="d-flex flex-wrap gap-2 mb-3">
      @forelse($active as $k => $v)
        <span class="m-change-tag">
          <span class="m-change-tag-name">{{ $sliders[$k]['label'] ?? $k }}</span>
          <span class="m-change-tag-val">{{ $v > 0 ? '+'.$v : $v }}</span>
        </span>
      @empty
        <span class="small" style="color:var(--color-text-muted)">Belum ada perubahan slider pada draft ini.</span>
      @endforelse
    </div>

    <div class="small d-flex flex-wrap gap-3" style="color:var(--color-text-secondary)">
      <span><strong>Rotasi:</strong> {{ $photo->rotation }}&deg;</span>
      <span><strong>Rasio:</strong> {{ $photo->crop_ratio ?: 'Asli' }}</span>
      @if(!empty($ai['ai_effects']) && is_array($ai['ai_effects']))
        @foreach($ai['ai_effects'] as $ef)
          @if(($ef['strength'] ?? 0) > 0)
            <span><strong>{{ $ef['label'] ?? $ef['type'] }}:</strong> {{ $ef['strength'] }}%</span>
          @endif
        @endforeach
      @else
        @if(!empty($ai['sunlight']) && ($ai['sunlight']['enabled'] ?? true) && ($ai['sunlight']['strength'] ?? 0) > 0)
          <span><strong>Efek Sinar Matahari:</strong> {{ $ai['sunlight']['strength'] }}%</span>
        @endif
        @if(!empty($ai['glow']) && (int) $ai['glow'] > 0)
          <span><strong>Glow Lembut:</strong> {{ $ai['glow'] }}%</span>
        @endif
      @endif
      @if(!empty($ai['masks']) && is_array($ai['masks']))
        <span><strong>Masking Lokal:</strong> {{ count($ai['masks']) }} area</span>
      @endif
    </div>
  </div>
</div>
@endsection

