@extends('layouts.app')
@section('title', 'Masuk')
@section('hide-footer', '1')

@section('content')
<div class="m-container">
  <div class="m-auth-grid">
    <div class="m-brand-panel">
      <span class="moodly-overline">SELAMAT DATANG KEMBALI</span>
      <h1 class="m-h2 mb-0">Lanjutkan dari terakhir kamu tinggalkan.</h1>
      <p class="m-body-l mb-0">Draft, mood favorit, dan riwayat editmu tersimpan rapi di Draft Foto Saya.</p>
      <div class="m-brand-panel-art">
        <x-mood-art mood="cozy" />
      </div>
    </div>

    <div class="m-form-card">
      <h2 class="h4 fw-bold mb-1">Masuk ke Moodly</h2>
      <p class="small mb-4" style="color:var(--color-text-secondary)">Pakai email yang kamu daftarkan.</p>

      <div class="m-banner-draft" id="pendingDraftBanner">
        <x-icon name="info" :size="20" />
        <span id="pendingDraftText">Hasil editmu tetap aman. Masuk untuk menyimpannya ke Draft Foto Saya.</span>
      </div>

      <form method="POST" action="{{ route('login') }}" novalidate>@csrf
        <div class="m-field">
          <label for="loginEmail">Email</label>
          <input id="loginEmail" type="email" name="email" value="{{ old('email') }}" placeholder="nama@email.com"
                 class="m-input @error('email') is-invalid @enderror" required autofocus>
          @error('email')
            <div class="m-field-error"><x-icon name="alert-circle" :size="15" /> <span>{{ $message }}</span></div>
          @enderror
        </div>

        <div class="m-field">
          <label for="loginPassword">Kata sandi</label>
          <input id="loginPassword" type="password" name="password" placeholder="••••••••"
                 class="m-input @error('password') is-invalid @enderror" required>
          @error('password')
            <div class="m-field-error"><x-icon name="alert-circle" :size="15" /> <span>{{ $message }}</span></div>
          @enderror
        </div>

        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
          <label class="d-inline-flex align-items-center gap-2 small" style="cursor:pointer; color:var(--color-text-secondary)">
            <input type="checkbox" name="remember" class="form-check-input m-0"> Ingat saya
          </label>
          <span class="small fw-semibold" style="color:var(--color-text-brand)">Demo: demo@moodly.test / password</span>
        </div>

        <button type="submit" class="m-btn m-btn-primary m-btn-lg w-100 mb-3">
          <span>Masuk &amp; simpan foto</span>
          <x-icon name="arrow-right" :size="18" />
        </button>
      </form>

      <p class="small text-center mb-3" style="color:var(--color-text-secondary)">
        Belum punya akun? <a href="{{ route('register') }}" class="fw-semibold text-decoration-none" style="color:var(--color-text-brand)">Daftar</a>
      </p>
      <p class="text-center mb-0" style="font-size:12px; color:var(--color-text-muted)">
        Dengan melanjutkan, kamu menyetujui Kebijakan Privasi Moodly.
      </p>
    </div>
  </div>
</div>
@endsection
