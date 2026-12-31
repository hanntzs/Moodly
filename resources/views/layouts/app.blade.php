<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>@yield('title', 'Moodly') · Foto bagus, tinggal pilih rasanya</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,600,0,1;1,9..144,600,0,1&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  @vite(['resources/scss/app.scss', 'resources/js/app.js'])
</head>
<body class="@yield('body-class', '')">

@unless(View::hasSection('hide-chrome'))
<header class="m-navbar">
  <div class="m-container m-navbar-inner">
    <a href="{{ route('home') }}" class="text-decoration-none">
      <x-logo />
    </a>

    <nav aria-label="Navigasi utama">
      <ul class="m-nav-links">
        <li><a class="m-nav-link" href="{{ route('home') }}#fitur">Fitur</a></li>
        <li><a class="m-nav-link" href="{{ route('home') }}#mood">Mood</a></li>
        <li><a class="m-nav-link" href="{{ route('home') }}#cara-kerja">Cara Kerja</a></li>
        <li>
          <a class="m-nav-link {{ request()->routeIs('presets.*') ? 'is-active' : '' }}"
             href="{{ auth()->check() ? route('presets.index') : route('login') }}">Preset</a>
        </li>
        <li>
          <a class="m-nav-link {{ request()->routeIs('gallery.*', 'history') ? 'is-active' : '' }}"
             href="{{ auth()->check() ? route('gallery.index') : route('login') }}">Draft Foto Saya</a>
        </li>
      </ul>
    </nav>

    <div class="m-nav-actions">
      @auth
        <div class="dropdown">
          <button class="m-user-pill" type="button" data-bs-toggle="dropdown" aria-expanded="false">
            <span class="m-user-avatar">{{ strtoupper(mb_substr(auth()->user()->name, 0, 1)) }}</span>
            <span class="d-none d-sm-inline">{{ auth()->user()->name }}</span>
            <x-icon name="chevron-down" :size="15" />
          </button>
          <ul class="dropdown-menu dropdown-menu-end m-dropdown-menu">
            <li><a class="dropdown-item" href="{{ route('gallery.index') }}"><x-icon name="image" :size="16" /> Draft Foto Saya</a></li>
            <li><a class="dropdown-item" href="{{ route('presets.index') }}"><x-icon name="bookmark" :size="16" /> Preset Saya</a></li>
            <li><a class="dropdown-item" href="{{ route('history') }}"><x-icon name="file-text" :size="16" /> Riwayat Edit</a></li>
            <li><hr class="dropdown-divider"></li>
            <li>
              <form method="POST" action="{{ route('logout') }}">@csrf
                <button type="submit" class="dropdown-item text-danger"><x-icon name="x" :size="16" /> Keluar</button>
              </form>
            </li>
          </ul>
        </div>
        <a href="{{ route('editor', ['upload' => 1]) }}" class="m-btn m-btn-primary m-btn-md m-nav-cta">
          <span>Mulai Edit</span>
          <x-icon name="arrow-right" :size="16" />
        </a>
      @else
        <a href="{{ route('login') }}" class="m-btn m-btn-ghost m-btn-md d-none d-sm-inline-flex">Masuk</a>
        <a href="{{ route('editor', ['upload' => 1]) }}" class="m-btn m-btn-primary m-btn-md m-nav-cta">
          <span>Mulai Edit</span>
          <x-icon name="arrow-right" :size="16" />
        </a>
      @endauth
      <button type="button"
              class="m-icon-btn m-nav-toggle d-lg-none"
              data-bs-toggle="offcanvas"
              data-bs-target="#mobileNavDrawer"
              aria-controls="mobileNavDrawer"
              aria-label="Buka menu navigasi">
        <x-icon name="menu" :size="20" />
      </button>
    </div>
  </div>
</header>

{{-- Mobile & Tablet Slide-in Navigation Drawer --}}
<div class="offcanvas offcanvas-end m-mobile-drawer" tabindex="-1" id="mobileNavDrawer" aria-labelledby="mobileNavLabel">
  <div class="offcanvas-header">
    <a href="{{ route('home') }}" class="text-decoration-none" id="mobileNavLabel">
      <x-logo :compact="true" />
    </a>
    <button type="button" class="m-icon-btn is-ghost" data-bs-dismiss="offcanvas" aria-label="Tutup menu">
      <x-icon name="x" :size="18" />
    </button>
  </div>
  <div class="offcanvas-body d-flex flex-column gap-3">
    <nav class="d-flex flex-column gap-1" aria-label="Navigasi mobile">
      <a class="m-drawer-link {{ request()->routeIs('home') ? 'is-active' : '' }}" href="{{ route('home') }}">Beranda</a>
      <a class="m-drawer-link" href="{{ route('home') }}#fitur" data-drawer-close>Fitur</a>
      <a class="m-drawer-link" href="{{ route('home') }}#mood" data-drawer-close>Mood</a>
      <a class="m-drawer-link" href="{{ route('home') }}#cara-kerja" data-drawer-close>Cara Kerja</a>
      <a class="m-drawer-link {{ request()->routeIs('presets.*') ? 'is-active' : '' }}"
         href="{{ auth()->check() ? route('presets.index') : route('login') }}">
        <x-icon name="bookmark" :size="16" /> <span>Preset Saya</span>
      </a>
      <a class="m-drawer-link {{ request()->routeIs('gallery.*') ? 'is-active' : '' }}"
         href="{{ auth()->check() ? route('gallery.index') : route('login') }}">
        <x-icon name="image" :size="16" /> <span>Draft Foto Saya</span>
      </a>
      @auth
        <a class="m-drawer-link {{ request()->routeIs('history') ? 'is-active' : '' }}" href="{{ route('history') }}">
          <x-icon name="file-text" :size="16" /> <span>Riwayat Edit</span>
        </a>
      @endauth
    </nav>

    <div class="mt-auto pt-3 border-top d-flex flex-column gap-2" style="border-color:var(--color-border-default)!important">
      <a href="{{ route('editor', ['upload' => 1]) }}" class="m-btn m-btn-primary m-btn-lg w-100">
        <span>Mulai Edit Foto</span>
        <x-icon name="arrow-right" :size="17" />
      </a>
      @auth
        <div class="d-flex align-items-center justify-content-between px-2 pt-2">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <span class="m-user-avatar">{{ strtoupper(mb_substr(auth()->user()->name, 0, 1)) }}</span>
            <div class="min-w-0">
              <div class="fw-bold text-truncate" style="font-size:13.5px">{{ auth()->user()->name }}</div>
              <div class="text-truncate" style="font-size:11.5px; color:var(--color-text-muted)">{{ auth()->user()->email }}</div>
            </div>
          </div>
          <form method="POST" action="{{ route('logout') }}">@csrf
            <button type="submit" class="m-btn m-btn-danger-soft m-btn-sm">Keluar</button>
          </form>
        </div>
      @else
        <div class="d-grid gap-2" style="grid-template-columns:1fr 1fr">
          <a href="{{ route('login') }}" class="m-btn m-btn-secondary m-btn-md">Masuk</a>
          <a href="{{ route('register') }}" class="m-btn m-btn-ghost m-btn-md">Daftar</a>
        </div>
      @endauth
    </div>
  </div>
</div>
@endunless

@if(session('success'))
  <div id="flash" data-msg="{{ session('success') }}" data-type="success" hidden></div>
@endif
@if(session('error'))
  <div id="flash" data-msg="{{ session('error') }}" data-type="error" hidden></div>
@endif

<main class="@yield('main-class', '')">
  @yield('content')
</main>

@unless(View::hasSection('hide-chrome') || View::hasSection('hide-footer'))
<footer class="m-footer">
  <div class="m-container m-footer-inner">
    <div>
      <x-logo />
      <p class="mb-0 mt-2 small" style="color:var(--color-text-secondary)">Foto bagus, tinggal pilih rasanya.</p>
    </div>
    <ul class="m-footer-links">
      <li><a href="{{ route('editor', ['upload' => 1]) }}">Editor</a></li>
      <li><a href="{{ auth()->check() ? route('gallery.index') : route('login') }}">Draft Foto Saya</a></li>
      <li><a href="{{ auth()->check() ? route('presets.index') : route('login') }}">Preset</a></li>
      @guest
        <li><a href="{{ route('login') }}">Masuk</a></li>
        <li><a href="{{ route('register') }}">Daftar</a></li>
      @else
        <li><a href="{{ route('history') }}">Riwayat</a></li>
      @endguest
    </ul>
    <div class="small text-md-end" style="color:var(--color-text-muted); max-width:220px">
      &copy; {{ date('Y') }} Moodly &middot; Final Project PAW Telkom University Surabaya
    </div>
  </div>
</footer>
@endunless

<div class="m-toast-stack" id="mToastStack" aria-live="polite"></div>

</body>
</html>
