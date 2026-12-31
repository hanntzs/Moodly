@extends('layouts.app')
@section('title', 'Daftar')
@section('hide-footer', '1')

@section('content')
<div class="m-container">
  <div class="m-auth-grid">
    <div class="m-brand-panel">
      <span class="moodly-overline">DAFTAR GRATIS</span>
      <h1 class="m-h2 mb-0">Satu akun, semua rasa tersimpan.</h1>
      <p class="m-body-l mb-0">Simpan hasil edit, mood favorit, dan lanjutkan kapan saja. Foto aslimu tetap utuh.</p>
      <div class="m-brand-panel-art">
        <x-mood-art mood="dreamy" />
      </div>
    </div>

    <div class="m-form-card">
      <h2 class="h4 fw-bold mb-1">Buat akun Moodly</h2>
      <p class="small mb-3" style="color:var(--color-text-secondary)">Cuma butuh satu menit.</p>

      <div class="m-banner-draft" id="pendingDraftBanner">
        <x-icon name="info" :size="20" />
        <span id="pendingDraftText">Hasil editmu tetap aman. Daftar gratis untuk menyimpannya di Draft Foto Saya.</span>
      </div>

      <form method="POST" action="{{ route('register') }}" novalidate>@csrf
        @foreach([
          ['name', 'Nama', 'text', 'Nama lengkap'],
          ['email', 'Email', 'email', 'nama@email.com'],
          ['password', 'Kata sandi', 'password', 'Minimal 6 karakter'],
          ['password_confirmation', 'Ulangi kata sandi', 'password', 'Ketik ulang kata sandi'],
        ] as [$field, $label, $type, $placeholder])
          <div class="m-field">
            <label for="reg_{{ $field }}">{{ $label }}</label>
            <input id="reg_{{ $field }}" type="{{ $type }}" name="{{ $field }}"
                   value="{{ $type === 'password' ? '' : old($field) }}"
                   placeholder="{{ $placeholder }}"
                   class="m-input @error($field) is-invalid @enderror" required>
            @error($field)
              <div class="m-field-error"><x-icon name="alert-circle" :size="15" /> <span>{{ $message }}</span></div>
            @enderror
          </div>
        @endforeach

        <button type="submit" class="m-btn m-btn-primary m-btn-lg w-100 mt-2 mb-3">
          <span>Daftar &amp; simpan foto</span>
          <x-icon name="arrow-right" :size="18" />
        </button>
      </form>

      <p class="small text-center mb-2" style="color:var(--color-text-secondary)">
        Sudah punya akun? <a href="{{ route('login') }}" class="fw-semibold text-decoration-none" style="color:var(--color-text-brand)">Masuk</a>
      </p>
      <p class="text-center mb-0" style="font-size:12px; color:var(--color-text-muted)">
        Dengan melanjutkan, kamu menyetujui Kebijakan Privasi Moodly.
      </p>
    </div>
  </div>
</div>
@endsection
