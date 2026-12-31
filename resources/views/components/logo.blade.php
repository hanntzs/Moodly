@props(['compact' => false])
<span {{ $attributes->merge(['class' => 'moodly-logo' . ($compact ? ' is-compact' : '')]) }}>
  <span class="moodly-logo-mark" aria-hidden="true">
    <svg width="{{ $compact ? 30 : 36 }}" height="{{ $compact ? 30 : 36 }}" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="36" height="36" rx="10" fill="#E8613C"/>
      <circle cx="24" cy="12.5" r="3.5" fill="#FBF7F1"/>
      <path d="M6.5 24.5C10.5 18.5 15.5 19.5 19 23.5C22.5 27.5 26.5 26.5 29.5 22" stroke="#FBF7F1" stroke-width="2.6" stroke-linecap="round"/>
    </svg>
  </span>
  <span class="moodly-logo-word">moodly</span>
</span>
