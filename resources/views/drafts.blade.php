@extends('layouts.app')

@section('title', 'Draft Foto Saya — Moodly')

@section('content')
<div class="min-h-screen flex flex-col bg-[var(--color-bg-surface)]">
    <div class="w-full border-b border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] px-6 xl:px-24">
        @include('components.navbar', ['active' => 'drafts'])
    </div>

    <main class="w-full max-w-[1440px] mx-auto px-6 xl:px-24 py-10 flex flex-col gap-7">
        {{-- Title Row --}}
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex flex-col gap-1.5">
                <h1 class="text-[32px] font-bold tracking-[-0.5px] text-[var(--color-text-primary)]">Draft foto saya</h1>
                <p class="text-[16px] text-[var(--color-text-secondary)]">Lanjutkan edit dari terakhir kamu tinggalkan. Foto asli tidak pernah berubah.</p>
            </div>
            <a href="{{ route('editor', ['mode' => 'otomatis']) }}"
               class="bg-[var(--color-bg-brand)] hover:bg-[var(--color-bg-brand-hover)] text-[var(--color-text-inverse)] px-6 py-3.5 rounded-full text-[15px] font-semibold inline-flex items-center gap-2 self-start sm:self-auto transition">
                <span>+ Unggah foto</span>
                <img src="{{ asset('assets/moodly/912fef769f78e46a.svg') }}" alt="" class="w-4 h-4">
            </a>
        </div>

        {{-- Filter Chips --}}
        <div class="flex flex-wrap items-center gap-2" id="draft-filters">
            @foreach(['Semua', 'Otomatis', 'Mood', 'Manual'] as $idx => $chip)
            <button type="button" data-filter="{{ strtolower($chip) }}"
                class="draft-chip px-4 py-2 rounded-full text-[14px] font-bold transition cursor-pointer {{ $idx === 0 ? 'bg-[var(--color-bg-inverse)] text-[var(--color-text-inverse)]' : 'bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)]' }}">
                {{ $chip }}
            </button>
            @endforeach
        </div>

        {{-- Grid Draft --}}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" id="draft-grid">
            @foreach([
                ['pantai-sore.jpg', 'Otomatis', 'otomatis', '2 jam lalu', 'from-[#fcbf73] to-[#407399]', 'otomatis', ''],
                ['kopi-pagi.jpg', 'Mood · Cozy', 'mood', 'Kemarin', 'from-[#e59966] to-[#593326]', 'mood', 'cozy'],
                ['kota-malam.jpg', 'Mood · Sinematik', 'mood', '2 hari lalu', 'from-[#334d73] to-[#141424]', 'mood', 'sinematik'],
                ['taman.jpg', 'Manual', 'manual', '5 hari lalu', 'from-[#b2e099] to-[#336640]', 'manual', ''],
                ['langit-dreamy.jpg', 'Mood · Dreamy', 'mood', '1 minggu lalu', 'from-[#f2bfe5] to-[#8c99e5]', 'mood', 'dreamy'],
                ['jalan-retro.jpg', 'Mood · Retro', 'mood', '2 minggu lalu', 'from-[#f2cc80] to-[#995940]', 'mood', 'retro'],
            ] as [$file, $badge, $cat, $time, $grad, $routeMode, $routeMood])
            <a href="{{ route('editor', array_filter(['mode' => $routeMode, 'mood' => $routeMood, 'file' => $file])) }}"
               data-category="{{ $cat }}"
               class="draft-card bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] hover:border-[var(--color-border-brand)] rounded-[24px] overflow-hidden flex flex-col transition hover:shadow-md">
                <div class="h-[170px] w-full bg-gradient-to-b {{ $grad }}"></div>
                <div class="p-4 flex flex-col gap-1.5">
                    <p class="text-[15px] font-bold text-[var(--color-text-primary)]">{{ $file }}</p>
                    <div class="flex items-center gap-2">
                        <span class="bg-[var(--color-bg-brand-soft)] text-[var(--color-text-brand)] text-[11px] font-bold px-2 py-0.5 rounded-full">{{ $badge }}</span>
                        <span class="text-[12px] font-medium text-[var(--color-text-muted)]">{{ $time }}</span>
                    </div>
                </div>
            </a>
            @endforeach
        </div>
    </main>
</div>

@push('scripts')
<script>
document.addEventListener('DOMContentLoaded', () => {
    const chips = document.querySelectorAll('.draft-chip');
    const cards = document.querySelectorAll('.draft-card');
    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            const filter = chip.dataset.filter;
            chips.forEach(c => {
                c.className = 'draft-chip px-4 py-2 rounded-full text-[14px] font-bold transition cursor-pointer bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)]';
            });
            chip.className = 'draft-chip px-4 py-2 rounded-full text-[14px] font-bold transition cursor-pointer bg-[var(--color-bg-inverse)] text-[var(--color-text-inverse)]';
            cards.forEach(card => {
                const show = filter === 'semua' || card.dataset.category === filter;
                card.style.display = show ? 'flex' : 'none';
            });
        });
    });
});
</script>
@endpush
@endsection
