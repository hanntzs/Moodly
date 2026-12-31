@props(['active' => 'landing'])

<header class="w-full max-w-[1248px] mx-auto flex flex-wrap items-center justify-between gap-4 py-5 px-6 xl:px-0">
    <a href="{{ route('landing') }}" class="flex items-center gap-2.5 shrink-0 no-underline">
        <img src="{{ asset('assets/moodly/c5a5ab2987f159d7.svg') }}" alt="Moodly" class="w-9 h-9 shrink-0">
        <span class="font-display font-semibold text-[26px] tracking-[-0.8px] text-[var(--color-text-primary)] leading-none">moodly</span>
    </a>

    <nav class="hidden md:flex items-center gap-9 text-[14px] font-semibold text-[var(--color-text-secondary)]">
        <a href="{{ route('landing') }}#fitur" class="hover:text-[var(--color-text-primary)] transition">Fitur</a>
        <a href="{{ route('landing') }}#mood" class="hover:text-[var(--color-text-primary)] transition">Mood</a>
        <a href="{{ route('landing') }}#cara-kerja" class="hover:text-[var(--color-text-primary)] transition">Cara Kerja</a>
        <a href="{{ route('landing') }}#transparansi" class="hover:text-[var(--color-text-primary)] transition">Transparansi</a>
        <a href="{{ route('drafts') }}" class="{{ $active === 'drafts' ? 'text-[var(--color-text-brand)]' : 'hover:text-[var(--color-text-primary)]' }} transition">Draft Foto Saya</a>
    </nav>

    <div class="flex items-center gap-2">
        <a href="{{ route('login') }}" class="px-4 py-3 rounded-full text-[14px] font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition">
            Masuk
        </a>
        <a href="{{ route('editor', ['mode' => 'otomatis']) }}" class="bg-[var(--color-bg-brand)] hover:bg-[var(--color-bg-brand-hover)] text-[var(--color-text-inverse)] px-4 py-3 rounded-full text-[14px] font-semibold flex items-center gap-2 transition">
            <span>Coba Gratis</span>
            <img src="{{ asset('assets/moodly/912fef769f78e46a.svg') }}" alt="" class="w-[18px] h-[18px]">
        </a>
    </div>
</header>
