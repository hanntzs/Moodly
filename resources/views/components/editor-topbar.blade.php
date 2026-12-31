@props(['mode' => 'otomatis', 'fileName' => 'pantai-sore.jpg'])

<header class="w-full h-16 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-6 flex items-center justify-between gap-4 shrink-0">
    {{-- Left: Logo + File info --}}
    <div class="flex items-center gap-4 min-w-0">
        <a href="{{ route('landing') }}" class="flex items-center gap-2 shrink-0">
            <img src="{{ asset('assets/moodly/fe6255c47dbdc6ae.svg') }}" alt="Moodly" class="w-[30px] h-[30px]">
            <span class="font-display font-semibold text-[22px] tracking-[-0.68px] text-[var(--color-text-primary)] leading-none">moodly</span>
        </a>
        <div class="h-6 w-px bg-[var(--color-bg-muted)] hidden sm:block"></div>
        <div class="hidden sm:flex flex-col leading-tight min-w-0">
            <span id="editor-filename" class="text-[14px] font-semibold text-[var(--color-text-primary)] truncate">{{ $fileName }}</span>
            <span id="editor-save-status" class="text-[12px] font-medium text-[var(--color-text-secondary)]">Tersimpan otomatis</span>
        </div>
    </div>

    {{-- Center: Mode Tabs --}}
    <div class="bg-[var(--color-bg-subtle)] p-1 rounded-full flex items-center gap-1" role="tablist" aria-label="Mode Editor">
        <button type="button" data-mode-tab="otomatis"
            class="mode-tab px-4 py-1.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 transition cursor-pointer {{ $mode === 'otomatis' ? 'bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]' }}">
            <img src="{{ asset('assets/moodly/2f15c98d486ac4c4.svg') }}" alt="" class="w-4 h-4">
            <span>Otomatis</span>
        </button>
        <button type="button" data-mode-tab="mood"
            class="mode-tab px-4 py-1.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 transition cursor-pointer {{ $mode === 'mood' ? 'bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]' }}">
            <img src="{{ asset('assets/moodly/bbb14a5e8aa1d1a1.svg') }}" alt="" class="w-4 h-4">
            <span>Mood</span>
        </button>
        <button type="button" data-mode-tab="manual"
            class="mode-tab px-4 py-1.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 transition cursor-pointer {{ $mode === 'manual' ? 'bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]' }}">
            <img src="{{ asset('assets/moodly/1938d9ea7a6e7382.svg') }}" alt="" class="w-4 h-4">
            <span>Manual</span>
        </button>
    </div>

    {{-- Right: Undo, Redo, Compare, Export --}}
    <div class="flex items-center gap-2 shrink-0">
        <button type="button" id="btn-undo" title="Undo" class="w-9 h-9 rounded-full border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition cursor-pointer">
            <img src="{{ asset('assets/moodly/06de3460420a2999.svg') }}" alt="Undo" class="w-4 h-4">
        </button>
        <button type="button" id="btn-redo" title="Redo" class="w-9 h-9 rounded-full border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition cursor-pointer">
            <img src="{{ asset('assets/moodly/b912454f8389610a.svg') }}" alt="Redo" class="w-4 h-4">
        </button>
        <button type="button" id="btn-compare-top" class="hidden md:flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-subtle)] text-[13px] font-semibold text-[var(--color-text-primary)] transition cursor-pointer">
            <img src="{{ asset('assets/moodly/cc2787696d3836fe.svg') }}" alt="" class="w-4 h-4">
            <span>Bandingkan</span>
        </button>
        <button type="button" id="btn-export-top" class="bg-[var(--color-bg-brand)] hover:bg-[var(--color-bg-brand-hover)] text-[var(--color-text-inverse)] px-4 py-2 rounded-full text-[13px] font-semibold flex items-center gap-1.5 transition cursor-pointer">
            <span>Ekspor</span>
        </button>
    </div>
</header>
