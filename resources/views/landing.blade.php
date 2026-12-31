@extends('layouts.app')

@section('title', 'Moodly — Foto bagus, tinggal pilih rasanya.')

@section('content')
<div class="w-full flex flex-col items-center bg-[var(--color-bg-canvas)]">

    {{-- HERO --}}
    <section class="w-full max-w-[1440px] px-6 xl:px-24 pb-14">
        @include('components.navbar', ['active' => 'landing'])

        <div class="flex flex-col lg:flex-row items-center gap-14 pt-10 lg:pt-12">
            {{-- Left Copy --}}
            <div class="w-full lg:w-[560px] shrink-0 flex flex-col gap-7 items-start">
                <div class="bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] rounded-full pl-3 pr-4 py-2 flex items-center gap-2">
                    <img src="{{ asset('assets/moodly/2f15c98d486ac4c4.svg') }}" alt="" class="w-4 h-4">
                    <span class="text-[14px] font-semibold text-[var(--color-text-primary)]">Editor foto tanpa istilah teknis</span>
                </div>

                <h1 class="font-display font-semibold text-[48px] sm:text-[64px] xl:text-[72px] leading-[1.05] tracking-[-2px] text-[var(--color-text-primary)]">
                    Foto bagus, tinggal pilih <em class="italic text-[var(--color-text-brand)]">rasanya</em>.
                </h1>

                <p class="text-[18px] sm:text-[20px] leading-[1.6] text-[var(--color-text-secondary)] max-w-[520px]">
                    Moodly mengganti istilah seperti exposure dan highlights dengan bahasa sehari-hari. Pilih satu tap otomatis, pilih suasana, atau atur detailnya sendiri.
                </p>

                <div class="flex flex-wrap items-center gap-3">
                    <button type="button" data-open-upload
                        class="bg-[var(--color-bg-brand)] hover:bg-[var(--color-bg-brand-hover)] text-[var(--color-text-inverse)] px-6 py-4 rounded-full text-[16px] font-semibold flex items-center gap-2 transition cursor-pointer">
                        <span>Unggah Foto</span>
                        <img src="{{ asset('assets/moodly/23cc187ce6bcbdee.svg') }}" alt="" class="w-5 h-5">
                    </button>
                    <a href="#cara-kerja"
                        class="bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-strong)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] px-6 py-4 rounded-full text-[16px] font-semibold transition">
                        Lihat cara kerja
                    </a>
                </div>

                <div class="flex items-center gap-2 text-[12px] font-medium text-[var(--color-text-secondary)] tracking-[0.2px]">
                    <img src="{{ asset('assets/moodly/e40ae515e4429410.svg') }}" alt="" class="w-4 h-4 shrink-0">
                    <span>Gratis · Bisa dicoba tanpa login · Foto diproses di browser</span>
                </div>
            </div>

            {{-- Right Interactive Editor Preview --}}
            <div class="relative w-full max-w-[632px] mx-auto lg:mx-0">
                <div class="bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-[28px] p-4 pb-5 shadow-[0_32px_64px_-8px_rgba(31,26,20,0.14),0_8px_16px_rgba(31,26,20,0.10)] flex flex-col gap-4">
                    {{-- Window Top Bar --}}
                    <div class="flex items-center justify-between px-1">
                        <div class="flex items-center gap-1.5">
                            <span class="w-2.5 h-2.5 rounded-full bg-[var(--color-bg-muted)]"></span>
                            <span class="w-2.5 h-2.5 rounded-full bg-[var(--color-bg-muted)]"></span>
                            <span class="w-2.5 h-2.5 rounded-full bg-[var(--color-bg-muted)]"></span>
                            <span class="ml-1.5 text-[12px] font-medium text-[var(--color-text-secondary)]">pantai-sore.jpg</span>
                        </div>
                        <div class="bg-[var(--color-bg-brand-soft)] rounded-full pl-2.5 pr-3 py-1.5 flex items-center gap-1.5">
                            <img src="{{ asset('assets/moodly/49536c6a1eacc727.svg') }}" alt="" class="w-3.5 h-3.5">
                            <span class="text-[12px] font-medium text-[var(--color-text-brand)]">Otomatis diterapkan</span>
                        </div>
                    </div>

                    {{-- Before-After Interactive Slider --}}
                    <div id="hero-ba-box" class="relative w-full h-[320px] sm:h-[400px] rounded-[20px] overflow-hidden select-none cursor-ew-resize bg-[var(--color-bg-subtle)]">
                        <img id="hero-after-img" src="{{ asset('assets/moodly/82b3c41907872521.svg') }}" alt="Sesudah" class="absolute inset-0 w-full h-full object-cover">
                        <div id="hero-before-clip" class="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                            <img src="{{ asset('assets/moodly/baa8645cb69c5277.svg') }}" alt="Sebelum" class="absolute inset-0 w-full max-w-none h-full object-cover" style="width: 600px;">
                        </div>
                        <div id="hero-ba-divider" class="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] bg-white pointer-events-none"></div>
                        <div id="hero-ba-handle" class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white shadow-[0_12px_16px_rgba(31,26,20,0.08),0_2px_3px_rgba(31,26,20,0.06)] flex items-center justify-center pointer-events-none">
                            <img src="{{ asset('assets/moodly/64605675bf8f45d9.svg') }}" alt="" class="w-5 h-5">
                        </div>
                        <span class="absolute top-4 left-4 bg-[#1f1a17]/55 text-[var(--color-text-inverse)] text-[12px] font-medium px-2.5 py-1 rounded-full">Sebelum</span>
                        <span id="hero-after-label" class="absolute top-4 right-4 bg-[#1f1a17]/55 text-[var(--color-text-inverse)] text-[12px] font-medium px-2.5 py-1 rounded-full">Sesudah · Cozy</span>
                    </div>

                    {{-- Mood Row --}}
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="text-[14px] font-semibold text-[var(--color-text-secondary)]">Saran mood:</span>
                            <button type="button" data-hero-mood="Cozy" class="hero-mood-btn bg-[var(--color-bg-inverse)] text-[var(--color-text-inverse)] pl-2.5 pr-4 py-2 rounded-full text-[14px] font-semibold flex items-center gap-2 cursor-pointer">
                                <span class="w-3.5 h-3.5 rounded-full bg-[var(--color-mood-cozy)]"></span> Cozy
                            </button>
                            <button type="button" data-hero-mood="Sinematik" class="hero-mood-btn bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] text-[var(--color-text-primary)] pl-2.5 pr-4 py-2 rounded-full text-[14px] font-semibold flex items-center gap-2 cursor-pointer">
                                <span class="w-3.5 h-3.5 rounded-full bg-[var(--color-mood-sinematik)]"></span> Sinematik
                            </button>
                            <button type="button" data-hero-mood="Dreamy" class="hero-mood-btn bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] text-[var(--color-text-primary)] pl-2.5 pr-4 py-2 rounded-full text-[14px] font-semibold flex items-center gap-2 cursor-pointer">
                                <span class="w-3.5 h-3.5 rounded-full bg-[var(--color-mood-dreamy)]"></span> Dreamy
                            </button>
                        </div>
                        <a href="{{ route('editor', ['mode' => 'manual']) }}" class="px-3 py-2 rounded-full text-[14px] font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-1.5 transition">
                            <span>Atur detail</span>
                            <img src="{{ asset('assets/moodly/ecc805d00375abda.svg') }}" alt="" class="w-4 h-4">
                        </a>
                    </div>

                    {{-- Intensity Slider --}}
                    <div class="flex flex-col gap-2">
                        <div class="flex items-center justify-between text-[14px] font-semibold">
                            <span class="text-[var(--color-text-primary)]">Intensitas mood</span>
                            <span id="hero-intensity-val" class="text-[var(--color-text-brand)]">60%</span>
                        </div>
                        <input id="hero-intensity-slider" type="range" min="0" max="100" value="60" class="moodly-range">
                    </div>
                </div>

                {{-- Floating Auto Changes Card --}}
                <div class="hidden xl:flex flex-col gap-2.5 bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-[20px] p-4 shadow-[0_32px_32px_rgba(31,26,20,0.14),0_8px_8px_rgba(31,26,20,0.10)] absolute -left-16 top-[350px]">
                    <p class="text-[14px] font-semibold text-[var(--color-text-primary)]">Yang diubah otomatis</p>
                    <div class="flex items-center gap-1.5">
                        <span class="bg-[var(--color-bg-brand-soft)] rounded-full px-2.5 py-1.5 text-[12px] font-medium">Terang <strong class="text-[var(--color-text-brand)]">+12</strong></span>
                        <span class="bg-[var(--color-bg-brand-soft)] rounded-full px-2.5 py-1.5 text-[12px] font-medium">Ketegasan <strong class="text-[var(--color-text-brand)]">+8</strong></span>
                        <span class="bg-[var(--color-bg-brand-soft)] rounded-full px-2.5 py-1.5 text-[12px] font-medium">Hangat <strong class="text-[var(--color-text-brand)]">+6</strong></span>
                    </div>
                </div>
            </div>
        </div>
    </section>

    {{-- PROBLEM / TRANSLATIONS --}}
    <section class="w-full max-w-[1440px] px-6 xl:px-24 py-24 lg:py-28">
        <div class="flex flex-col lg:flex-row items-center gap-14 lg:gap-20">
            <div class="w-full lg:w-[528px] shrink-0 flex flex-col gap-6">
                <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Masalahnya</p>
                <h2 class="font-display font-semibold text-[36px] sm:text-[40px] leading-[1.15] tracking-[-1px]">
                    Fotomu sudah bagus. Yang bikin malas itu <em class="italic text-[var(--color-text-brand)]">istilahnya</em>.
                </h2>
                <p class="text-[18px] sm:text-[20px] leading-[1.6] text-[var(--color-text-secondary)]">
                    Exposure, highlights, HSL… banyak orang berhenti mengedit karena istilahnya terasa asing. Moodly memakai kata yang kamu pakai sehari-hari.
                </p>
                <div class="bg-[var(--color-bg-subtle)] rounded-2xl px-5 py-4 text-[14px] text-[var(--color-text-secondary)]">
                    11 slider teknis, semuanya diberi nama yang langsung bisa dipahami.
                </div>
            </div>

            <div class="w-full flex-1 flex flex-col gap-3">
                @foreach([
                    ['Terang', 'Exposure'],
                    ['Ketegasan', 'Contrast'],
                    ['Area Paling Terang', 'Highlights'],
                    ['Area Paling Gelap', 'Shadows'],
                    ['Hangat-Dingin', 'Temperature'],
                    ['Gelap di Tepi', 'Vignette'],
                ] as [$friendly, $jargon])
                <div class="bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] rounded-xl pl-6 pr-3 py-3 flex items-center justify-between gap-4">
                    <span class="text-[16px] font-semibold text-[var(--color-text-primary)]">{{ $friendly }}</span>
                    <span class="bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] text-[13px] font-medium px-3 py-1.5 rounded-lg line-through decoration-[var(--color-text-muted)]">{{ $jargon }}</span>
                </div>
                @endforeach
            </div>
        </div>
    </section>

    {{-- THREE WAYS --}}
    <section id="fitur" class="w-full bg-[var(--color-bg-subtle)] py-24 lg:py-28 px-6 xl:px-24">
        <div class="max-w-[1248px] mx-auto flex flex-col items-center gap-16">
            <div class="text-center max-w-[760px] flex flex-col gap-4">
                <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Tiga lapisan interaksi</p>
                <h2 class="font-display font-semibold text-[36px] sm:text-[40px] leading-[1.15] tracking-[-1px]">
                    Mau seberapa repot? <em class="italic text-[var(--color-text-brand)]">Kamu yang pilih.</em>
                </h2>
                <p class="text-[18px] sm:text-[20px] leading-[1.6] text-[var(--color-text-secondary)]">
                    Mulai dari satu tap sampai kontrol penuh. Panel detail baru muncul saat kamu memintanya.
                </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12 w-full">
                <a href="{{ route('editor', ['mode' => 'otomatis']) }}" class="bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] hover:border-[var(--color-border-brand)] rounded-[28px] p-8 flex flex-col gap-4 transition">
                    <div class="w-14 h-14 rounded-xl bg-[var(--color-bg-brand-soft)] flex items-center justify-center">
                        <img src="{{ asset('assets/moodly/73718535900a3f28.svg') }}" alt="" class="w-7 h-7">
                    </div>
                    <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Lapisan 1 · Paling cepat</p>
                    <h3 class="text-[24px] font-bold tracking-[-0.4px]">Otomatis</h3>
                    <p class="text-[16px] leading-[1.6] text-[var(--color-text-secondary)] flex-1">
                        Satu tap. AI Moodly membaca foto lalu merapikan pencahayaan, kontras, warna, serta saran efek yang tetap bisa kamu kontrol.
                    </p>
                    <div class="h-px bg-[var(--color-bg-muted)] w-full"></div>
                    <p class="text-[12px] font-medium text-[var(--color-text-secondary)]">±3 detik · untuk yang paling malas</p>
                </a>

                <a href="{{ route('editor', ['mode' => 'mood']) }}" class="bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] hover:border-[var(--color-border-brand)] rounded-[28px] p-8 flex flex-col gap-4 transition">
                    <div class="w-14 h-14 rounded-xl bg-[var(--color-bg-brand-soft)] flex items-center justify-center">
                        <img src="{{ asset('assets/moodly/e4556f1baf34e638.svg') }}" alt="" class="w-7 h-7">
                    </div>
                    <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Lapisan 2 · Paling seru</p>
                    <h3 class="text-[24px] font-bold tracking-[-0.4px]">Mood</h3>
                    <p class="text-[16px] leading-[1.6] text-[var(--color-text-secondary)] flex-1">
                        Pilih suasana seperti Cozy, Sinematik, atau Dreamy, lalu atur kekuatannya dengan satu slider intensitas.
                    </p>
                    <div class="h-px bg-[var(--color-bg-muted)] w-full"></div>
                    <p class="text-[12px] font-medium text-[var(--color-text-secondary)]">6 mood · 1 slider · preview langsung</p>
                </a>

                <a href="{{ route('editor', ['mode' => 'manual']) }}" class="bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] hover:border-[var(--color-border-brand)] rounded-[28px] p-8 flex flex-col gap-4 transition">
                    <div class="w-14 h-14 rounded-xl bg-[var(--color-bg-brand-soft)] flex items-center justify-center">
                        <img src="{{ asset('assets/moodly/2e548852ab69ee16.svg') }}" alt="" class="w-7 h-7">
                    </div>
                    <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Lapisan 3 · Paling detail</p>
                    <h3 class="text-[24px] font-bold tracking-[-0.4px]">Manual</h3>
                    <p class="text-[16px] leading-[1.6] text-[var(--color-text-secondary)] flex-1">
                        Slider bernama ramah seperti Terang, Hangat-Dingin, dan Gelap di Tepi. Muncul hanya kalau kamu minta.
                    </p>
                    <div class="h-px bg-[var(--color-bg-muted)] w-full"></div>
                    <p class="text-[12px] font-medium text-[var(--color-text-secondary)]">11 slider · undo, redo, reset</p>
                </a>
            </div>
        </div>
    </section>

    {{-- MOODS --}}
    <section id="mood" class="w-full max-w-[1440px] px-6 xl:px-24 py-24 lg:py-28">
        <div class="flex flex-col lg:flex-row items-start gap-12">
            <div class="w-full lg:w-[360px] shrink-0 flex flex-col gap-7">
                <div class="flex flex-col gap-4">
                    <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Mode Mood</p>
                    <h2 class="font-display font-semibold text-[36px] sm:text-[40px] leading-[1.15] tracking-[-1px]">
                        Enam rasa, <em class="italic text-[var(--color-text-brand)]">satu foto.</em>
                    </h2>
                    <p class="text-[18px] leading-[1.6] text-[var(--color-text-secondary)]">
                        Setiap mood adalah kumpulan nilai slider. Pilih satu, lihat hasilnya langsung, lalu geser intensitasnya.
                    </p>
                </div>

                <div class="bg-[var(--color-bg-brand-soft)] rounded-2xl px-5 py-4 flex flex-col gap-1.5">
                    <p class="text-[14px] font-semibold text-[var(--color-text-primary)]">Tidak bingung memilih</p>
                    <p class="text-[14px] leading-[1.5] text-[var(--color-text-secondary)]">Moodly hanya menyarankan 2–3 mood yang paling cocok dengan fotomu.</p>
                </div>

                <a href="{{ route('editor', ['mode' => 'mood']) }}" class="bg-[var(--color-bg-brand)] hover:bg-[var(--color-bg-brand-hover)] text-[var(--color-text-inverse)] px-6 py-4 rounded-full text-[16px] font-semibold inline-flex items-center gap-2 self-start transition">
                    <span>Coba semua mood</span>
                    <img src="{{ asset('assets/moodly/2be3d16fc9add4a7.svg') }}" alt="" class="w-5 h-5">
                </a>
            </div>

            <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 w-full">
                @foreach([
                    ['Cozy', 'Hangat dan lembut, seperti sore di kafe.', '82b3c41907872521.svg', true],
                    ['Sinematik', 'Kontras teal-oranye ala adegan film.', 'ba3c62897d76458e.svg', false],
                    ['Dreamy', 'Pastel terang dan sedikit berkabut.', '4af571bf1c44fc1c.svg', false],
                    ['Moody', 'Gelap, dalam, dan penuh cerita.', '45f78fb22367998e.svg', false],
                    ['Segar', 'Cerah dan hijau, cocok untuk outdoor.', '0dcf61840693c47a.svg', false],
                    ['Retro', 'Kuning hangat seperti film lama.', '1b454b661ac0ec4c.svg', false],
                ] as [$mName, $mDesc, $mImg, $mSelected])
                <a href="{{ route('editor', ['mode' => 'mood', 'mood' => strtolower($mName)]) }}"
                   class="bg-[var(--color-bg-surface)] {{ $mSelected ? 'border-[2.5px] border-[var(--color-border-brand)] shadow-[0_12px_16px_rgba(31,26,20,0.08),0_2px_3px_rgba(31,26,20,0.06)]' : 'border-[1.5px] border-[var(--color-border-default)] hover:border-[var(--color-border-strong)]' }} rounded-[20px] p-2.5 pb-4 flex flex-col gap-3 transition">
                    <div class="h-[176px] rounded-[14px] overflow-hidden bg-[var(--color-bg-subtle)]">
                        <img src="{{ asset('assets/moodly/' . $mImg) }}" alt="{{ $mName }}" class="w-full h-full object-cover">
                    </div>
                    <div class="px-1.5 flex flex-col gap-1">
                        <p class="text-[18px] font-bold tracking-[-0.2px] text-[var(--color-text-primary)]">{{ $mName }}</p>
                        <p class="text-[14px] leading-[1.5] text-[var(--color-text-secondary)]">{{ $mDesc }}</p>
                    </div>
                </a>
                @endforeach
            </div>
        </div>
    </section>

    {{-- HOW IT WORKS --}}
    <section id="cara-kerja" class="w-full bg-[var(--color-bg-subtle)] py-24 lg:py-28 px-6 xl:px-24">
        <div class="max-w-[1248px] mx-auto flex flex-col items-center gap-16">
            <div class="text-center flex flex-col gap-4">
                <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Cara kerja</p>
                <h2 class="font-display font-semibold text-[36px] sm:text-[40px] leading-[1.15] tracking-[-1px]">
                    Dari unggah sampai unduh, <em class="italic text-[var(--color-text-brand)]">empat langkah.</em>
                </h2>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 w-full relative">
                @foreach([
                    ['1', 'Unggah foto', 'Pilih foto dari galeri atau seret ke editor. Maksimal sekitar 5 MB.'],
                    ['2', 'Moodly menganalisis', "Status 'Menganalisis foto…' muncul, lalu hasil otomatis langsung ditawarkan."],
                    ['3', 'Pilih rasanya', "Terima hasil otomatis, pilih mood, atau klik 'Atur lebih detail'."],
                    ['4', 'Bandingkan & unduh', 'Tahan tombol untuk melihat foto asli, lalu ekspor resolusi penuh.'],
                ] as [$num, $stTitle, $stDesc])
                <div class="flex flex-col gap-3 items-start relative">
                    <div class="w-12 h-12 rounded-full bg-[var(--color-bg-brand)] text-[var(--color-text-inverse)] font-bold text-[18px] flex items-center justify-center shadow-sm">
                        {{ $num }}
                    </div>
                    <h3 class="text-[18px] font-bold text-[var(--color-text-primary)]">{{ $stTitle }}</h3>
                    <p class="text-[14px] leading-[1.6] text-[var(--color-text-secondary)]">{{ $stDesc }}</p>
                </div>
                @endforeach
            </div>
        </div>
    </section>

    {{-- TRANSPARENCY (DARK) --}}
    <section id="transparansi" class="w-full bg-[var(--color-bg-inverse)] py-24 lg:py-28 px-6 xl:px-24">
        <div class="max-w-[1248px] mx-auto flex flex-col lg:flex-row items-center gap-16 lg:gap-20">
            <div class="w-full lg:w-[528px] shrink-0 flex flex-col gap-10">
                <div class="flex flex-col gap-4">
                    <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-inverse)]">Transparan</p>
                    <h2 class="font-display font-semibold text-[36px] sm:text-[40px] leading-[1.15] tracking-[-1px] text-[var(--color-text-inverse)]">
                        Otomatis, tapi <em class="italic text-[#f3a386]">tidak misterius.</em>
                    </h2>
                    <p class="text-[18px] sm:text-[20px] leading-[1.6] text-[var(--color-text-muted)]">
                        Setiap perubahan ditampilkan. Slider manual ikut bergeser, jadi kamu bisa belajar sekaligus mengoreksi.
                    </p>
                </div>

                <div class="flex flex-col gap-6">
                    @foreach([
                        ['Edit non-destruktif', 'Foto asli tetap aman. Yang disimpan hanya nilai slider.'],
                        ['AI yang bisa kamu kendalikan', 'AI memberi hasil awal dan efek, tapi setiap perubahan bisa kamu geser, kurangi, atau kembalikan ke Natural.'],
                        ['Selalu bisa kembali', 'Before-after, undo/redo, reset per slider, dan tombol Natural.'],
                    ] as [$ptTitle, $ptDesc])
                    <div class="flex items-start gap-4">
                        <div class="w-8 h-8 rounded-full bg-[var(--color-bg-brand)] flex items-center justify-center shrink-0">
                            <img src="{{ asset('assets/moodly/1111137508447d96.svg') }}" alt="" class="w-4 h-4">
                        </div>
                        <div class="flex flex-col gap-1">
                            <p class="text-[16px] font-semibold text-[var(--color-text-inverse)]">{{ $ptTitle }}</p>
                            <p class="text-[14px] leading-[1.5] text-[var(--color-text-muted)]">{{ $ptDesc }}</p>
                        </div>
                    </div>
                    @endforeach
                </div>
            </div>

            {{-- Right Panel Preview --}}
            <div class="w-full flex-1 bg-[var(--color-bg-surface)] rounded-[28px] p-8 shadow-[0_32px_32px_rgba(31,26,20,0.14)] flex flex-col gap-6">
                <div class="flex items-center justify-between">
                    <div>
                        <p class="text-[18px] font-bold text-[var(--color-text-primary)]">Hasil edit otomatis</p>
                        <p class="text-[12px] font-medium text-[var(--color-text-secondary)]">pantai-sore.jpg · dianalisis AI 0,8 detik</p>
                    </div>
                    <span class="border-[1.5px] border-[var(--color-border-strong)] rounded-full px-4 py-2 text-[13px] font-semibold text-[var(--color-text-primary)]">Natural</span>
                </div>

                <div class="flex flex-wrap gap-2">
                    @foreach([['Terang', '+12'], ['Ketegasan', '+8'], ['Area Paling Gelap', '+10'], ['Hangat-Dingin', '+6'], ['Kekuatan Warna', '+4']] as [$tagN, $tagV])
                    <span class="bg-[var(--color-bg-brand-soft)] rounded-full pl-2.5 pr-3 py-1.5 text-[12px] font-medium">
                        {{ $tagN }} <strong class="text-[var(--color-text-brand)]">{{ $tagV }}</strong>
                    </span>
                    @endforeach
                </div>

                <div class="bg-[var(--color-bg-subtle)] rounded-2xl p-5 flex flex-col gap-3">
                    <div class="flex items-center gap-4 text-[12px] font-medium text-[var(--color-text-secondary)]">
                        <span class="text-[14px] font-semibold text-[var(--color-text-primary)]">Histogram</span>
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-[3px] bg-[var(--color-bg-muted)]"></span> Sebelum</span>
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-[3px] bg-[var(--color-bg-brand)]"></span> Sesudah</span>
                    </div>
                    <div class="h-28 flex items-end gap-1 pt-2">
                        @foreach([35,42,52,62,73,84,95,103,108,110,106,99,90,80,71,63,56,50,46,44,43,41,37,33,29,25,22,20] as $i => $bh)
                        @php $ah = min(110, max(18, intval($bh * ($i > 10 ? 1.35 : 0.65)))); @endphp
                        <div class="flex-1 relative h-full flex items-end">
                            <div class="w-full bg-[var(--color-bg-muted)] rounded-t-[3px]" style="height: {{ $bh }}px"></div>
                            <div class="w-full bg-[var(--color-bg-brand)] opacity-75 rounded-t-[3px] absolute bottom-0 left-0" style="height: {{ $ah }}px"></div>
                        </div>
                        @endforeach
                    </div>
                    <p class="text-[12px] font-medium text-[var(--color-text-secondary)]">Foto awal cenderung gelap, jadi Terang dan Area Paling Gelap dinaikkan.</p>
                </div>
            </div>
        </div>
    </section>

    {{-- CTA BAND --}}
    <section class="w-full max-w-[1440px] px-6 xl:px-24 pt-24 pb-20">
        <div class="bg-[var(--color-bg-brand)] rounded-[32px] p-10 sm:p-16 flex flex-col lg:flex-row items-center justify-between gap-10 relative overflow-hidden">
            <div class="flex flex-col gap-4 text-[var(--color-text-inverse)] max-w-[620px] relative z-10">
                <h2 class="font-display font-semibold text-[38px] sm:text-[52px] leading-[1.1] tracking-[-1.5px]">
                    Fotomu sudah bagus. Tinggal pilih <em class="italic">rasanya</em>.
                </h2>
                <p class="text-[18px] sm:text-[20px] leading-[1.6] opacity-90">
                    Tanpa daftar, tanpa istilah teknis. Langsung coba di browser.
                </p>
            </div>
            <div class="flex flex-col items-center gap-3 relative z-10 shrink-0">
                <button type="button" data-open-upload
                    class="bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-subtle)] border-[1.5px] border-[var(--color-border-strong)] text-[var(--color-text-primary)] px-6 py-4 rounded-full text-[16px] font-semibold flex items-center gap-2 transition cursor-pointer">
                    <span>Unggah Foto Sekarang</span>
                    <img src="{{ asset('assets/moodly/23c1cf17135a923f.svg') }}" alt="" class="w-5 h-5">
                </button>
                <span class="text-[12px] font-medium text-[var(--color-text-inverse)]">Gratis · Foto tetap milikmu</span>
            </div>
        </div>
    </section>

    {{-- FOOTER --}}
    <footer class="w-full border-t border-[var(--color-border-default)]">
        <div class="max-w-[1440px] mx-auto px-6 xl:px-24 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div class="flex flex-col items-center md:items-start gap-2">
                <div class="flex items-center gap-2.5">
                    <img src="{{ asset('assets/moodly/c5a5ab2987f159d7.svg') }}" alt="Moodly" class="w-8 h-8">
                    <span class="font-display font-semibold text-[24px] tracking-[-0.8px]">moodly</span>
                </div>
                <p class="text-[14px] text-[var(--color-text-secondary)]">Foto bagus, tinggal pilih rasanya.</p>
            </div>

            <div class="flex flex-wrap items-center gap-7 text-[14px] font-semibold text-[var(--color-text-secondary)]">
                <a href="{{ route('editor', ['mode' => 'otomatis']) }}" class="hover:text-[var(--color-text-primary)]">Editor</a>
                <a href="{{ route('drafts') }}" class="hover:text-[var(--color-text-primary)]">Draft Foto Saya</a>
                <a href="{{ route('login') }}" class="hover:text-[var(--color-text-primary)]">Masuk</a>
                <a href="{{ route('register') }}" class="hover:text-[var(--color-text-primary)]">Daftar</a>
            </div>

            <div class="text-[12px] font-medium text-[var(--color-text-muted)] text-center md:text-right">
                <p>© 2026 Moodly · Final Project PAW</p>
                <p>Telkom University Surabaya</p>
            </div>
        </div>
    </footer>
</div>

{{-- Upload & Pilih Mode Modal --}}
<div id="upload-modal" class="fixed inset-0 z-50 hidden items-center justify-center bg-[#1e1b18]/50 backdrop-blur-xs p-4">
    <div class="bg-[var(--color-bg-surface)] rounded-[28px] max-w-[760px] w-full p-8 sm:p-10 shadow-2xl flex flex-col gap-6 relative">
        <button type="button" id="close-upload-modal" class="absolute top-6 right-6 w-9 h-9 rounded-full border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer">✕</button>

        <div class="flex flex-col gap-2">
            <p class="text-[12px] font-bold uppercase tracking-[1.6px] text-[var(--color-text-brand)]">Mulai Edit</p>
            <h3 class="font-display font-semibold text-[28px] sm:text-[32px] leading-tight">Unggah fotomu atau pakai foto contoh</h3>
            <p class="text-[14px] text-[var(--color-text-secondary)]">Pilih satu mode untuk mulai. Kamu selalu bisa ganti kapan saja.</p>
        </div>

        <label for="landing-file-input" class="border-2 border-dashed border-[var(--color-border-strong)] hover:border-[var(--color-border-brand)] bg-[var(--color-bg-canvas)] rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition text-center">
            <img src="{{ asset('assets/moodly/23c1cf17135a923f.svg') }}" alt="" class="w-7 h-7">
            <p id="landing-file-name" class="text-[15px] font-semibold text-[var(--color-text-primary)]">Klik untuk pilih foto dari perangkat (maks. 5 MB)</p>
            <p class="text-[12px] text-[var(--color-text-secondary)]">Atau langsung pilih mode di bawah untuk mencoba dengan pantai-sore.jpg</p>
            <input id="landing-file-input" type="file" accept="image/*" class="hidden">
        </label>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <a href="{{ route('editor', ['mode' => 'otomatis']) }}" data-mode-link="otomatis" class="border-[2px] border-[var(--color-border-brand)] bg-[var(--color-bg-brand-soft)]/40 rounded-2xl p-4 flex flex-col gap-1.5 hover:shadow-md transition">
                <span class="text-[11px] font-bold uppercase tracking-[1.4px] text-[var(--color-text-brand)]">1 · Paling cepat</span>
                <span class="text-[18px] font-bold">Otomatis (AI)</span>
                <span class="text-[13px] text-[var(--color-text-secondary)]">AI rapikan cahaya, warna & efek. Tetap bisa dikontrol.</span>
            </a>
            <a href="{{ route('editor', ['mode' => 'mood']) }}" data-mode-link="mood" class="border-[1.5px] border-[var(--color-border-default)] hover:border-[var(--color-border-brand)] rounded-2xl p-4 flex flex-col gap-1.5 hover:shadow-md transition">
                <span class="text-[11px] font-bold uppercase tracking-[1.4px] text-[var(--color-text-brand)]">2 · Paling seru</span>
                <span class="text-[18px] font-bold">Mood</span>
                <span class="text-[13px] text-[var(--color-text-secondary)]">Pilih suasana Cozy, Sinematik, atau Dreamy + 1 slider.</span>
            </a>
            <a href="{{ route('editor', ['mode' => 'manual']) }}" data-mode-link="manual" class="border-[1.5px] border-[var(--color-border-default)] hover:border-[var(--color-border-brand)] rounded-2xl p-4 flex flex-col gap-1.5 hover:shadow-md transition">
                <span class="text-[11px] font-bold uppercase tracking-[1.4px] text-[var(--color-text-brand)]">3 · Paling detail</span>
                <span class="text-[18px] font-bold">Manual</span>
                <span class="text-[13px] text-[var(--color-text-secondary)]">Atur sendiri lewat 11 slider berbahasa sehari-hari.</span>
            </a>
        </div>
    </div>
</div>

@push('scripts')
<script>
document.addEventListener('DOMContentLoaded', () => {
    // Hero Before-After interactive drag
    const baBox = document.getElementById('hero-ba-box');
    const clip = document.getElementById('hero-before-clip');
    const divider = document.getElementById('hero-ba-divider');
    const handle = document.getElementById('hero-ba-handle');
    if (baBox && clip && divider && handle) {
        let dragging = false;
        const setPos = (clientX) => {
            const rect = baBox.getBoundingClientRect();
            const pct = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
            clip.style.width = pct + '%';
            divider.style.left = pct + '%';
            handle.style.left = pct + '%';
        };
        baBox.addEventListener('pointerdown', (e) => { dragging = true; setPos(e.clientX); });
        window.addEventListener('pointermove', (e) => { if (dragging) setPos(e.clientX); });
        window.addEventListener('pointerup', () => { dragging = false; });
    }

    // Hero Mood chips & intensity preview
    const moodMap = {
        Cozy: { img: "{{ asset('assets/moodly/82b3c41907872521.svg') }}", filter: 'sepia(0.18) saturate(1.15)' },
        Sinematik: { img: "{{ asset('assets/moodly/ba3c62897d76458e.svg') }}", filter: 'contrast(1.12) saturate(1.08)' },
        Dreamy: { img: "{{ asset('assets/moodly/4af571bf1c44fc1c.svg') }}", filter: 'brightness(1.08) contrast(0.92)' },
    };
    const afterImg = document.getElementById('hero-after-img');
    const afterLabel = document.getElementById('hero-after-label');
    const intensitySlider = document.getElementById('hero-intensity-slider');
    const intensityVal = document.getElementById('hero-intensity-val');

    document.querySelectorAll('.hero-mood-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.hero-mood-btn').forEach(b => {
                b.className = 'hero-mood-btn bg-[var(--color-bg-surface)] border-[1.5px] border-[var(--color-border-default)] text-[var(--color-text-primary)] pl-2.5 pr-4 py-2 rounded-full text-[14px] font-semibold flex items-center gap-2 cursor-pointer';
            });
            btn.className = 'hero-mood-btn bg-[var(--color-bg-inverse)] text-[var(--color-text-inverse)] pl-2.5 pr-4 py-2 rounded-full text-[14px] font-semibold flex items-center gap-2 cursor-pointer';
            const mood = btn.dataset.heroMood;
            if (moodMap[mood] && afterImg) {
                afterImg.src = moodMap[mood].img;
                afterLabel.textContent = 'Sesudah · ' + mood;
            }
        });
    });

    if (intensitySlider && intensityVal && afterImg) {
        intensitySlider.addEventListener('input', () => {
            intensityVal.textContent = intensitySlider.value + '%';
            const ratio = intensitySlider.value / 100;
            afterImg.style.opacity = (0.35 + ratio * 0.65).toFixed(2);
        });
    }

    // Upload Modal
    const modal = document.getElementById('upload-modal');
    const openBtns = document.querySelectorAll('[data-open-upload]');
    const closeBtn = document.getElementById('close-upload-modal');
    const fileInput = document.getElementById('landing-file-input');
    const fileNameEl = document.getElementById('landing-file-name');

    openBtns.forEach(b => b.addEventListener('click', () => {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }));
    closeBtn?.addEventListener('click', () => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    });
    modal?.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
    });

    fileInput?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            alert('Ukuran foto maksimal 5 MB.');
            return;
        }
        fileNameEl.textContent = 'Foto dipilih: ' + file.name;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                sessionStorage.setItem('moodly_uploaded_image', reader.result);
                sessionStorage.setItem('moodly_uploaded_name', file.name);
            } catch (_) {}
        };
        reader.readAsDataURL(file);
    });
});
</script>
@endpush
@endsection
