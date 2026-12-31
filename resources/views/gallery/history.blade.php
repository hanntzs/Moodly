@extends('layouts.app')
@section('title', 'Riwayat Edit')

@section('content')
<div class="m-container py-5">
  <div class="m-page-head">
    <div>
      <a href="{{ route('gallery.index') }}" class="small fw-semibold text-decoration-none d-inline-flex align-items-center gap-1 mb-2" style="color:var(--color-text-brand)">
        <x-icon name="arrow-left" :size="15" /> Kembali ke Draft Foto Saya
      </a>
      <h1 class="m-page-title">Riwayat edit</h1>
      <p class="mb-0" style="color:var(--color-text-secondary)">Semua draft non-destruktif yang tersimpan di akunmu.</p>
    </div>
  </div>

  <div class="m-draft-card p-4">
    <div class="table-responsive">
      <table class="table align-middle mb-0" data-datatable>
        <thead>
          <tr>
            <th>Preview</th>
            <th>Nama Foto</th>
            <th>Mode</th>
            <th>Mood</th>
            <th>Intensitas</th>
            <th>Terakhir Diubah</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
        @foreach($photos as $p)
          <tr>
            <td>
              <img src="{{ route('gallery.preview', $p) }}" alt="{{ $p->original_name }}" style="width:60px;height:44px;object-fit:cover;border-radius:8px">
            </td>
            <td class="fw-semibold">{{ $p->original_name }}</td>
            <td><span class="m-mode-badge">{{ $p->mode_label }}</span></td>
            <td>{{ $p->mood->name ?? '—' }}</td>
            <td data-order="{{ $p->mood_intensity ?? 0 }}">{{ $p->mode === 'mood' && $p->mood_intensity !== null ? $p->mood_intensity.'%' : '—' }}</td>
            <td data-order="{{ $p->updated_at->timestamp }}">{{ $p->updated_at->format('d M Y H:i') }}</td>
            <td class="text-nowrap text-end">
              <a class="m-btn m-btn-secondary m-btn-sm" href="{{ route('editor.open', $p) }}">Buka</a>
              <a class="m-btn m-btn-ghost m-btn-sm" href="{{ route('gallery.recipe', $p) }}">PDF</a>
              <form method="POST" action="{{ route('gallery.destroy', $p) }}" class="d-inline"
                    data-confirm="Hapus draft “{{ $p->original_name }}”?"
                    data-text="Draft foto ini akan dihapus dari daftar Draft Foto Saya.">
                @csrf @method('DELETE')
                <button type="submit" class="m-btn m-btn-danger-soft m-btn-sm px-2" title="Hapus draft" aria-label="Hapus draft">
                  <x-icon name="trash" :size="14" />
                </button>
              </form>
            </td>
          </tr>
        @endforeach
        </tbody>
      </table>
    </div>
  </div>
</div>
@endsection
