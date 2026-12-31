@props(['name', 'size' => 20])
<svg width="{{ $size }}" height="{{ $size }}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" {{ $attributes->merge(['class' => 'moodly-icon']) }}>
@switch($name)
  @case('sparkles')
    <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>
    @break
  @case('palette')
    <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
    @break
  @case('sliders')
    <line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>
    @break
  @case('upload')
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>
    @break
  @case('arrow-right')
    <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
    @break
  @case('arrow-left')
    <path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>
    @break
  @case('check')
    <path d="M20 6 9 17l-5-5"/>
    @break
  @case('undo')
    <path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>
    @break
  @case('redo')
    <path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>
    @break
  @case('eye')
    <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>
    @break
  @case('download')
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>
    @break
  @case('lock')
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    @break
  @case('sun')
    <circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>
    @break
  @case('image')
    <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
    @break
  @case('user')
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
    @break
  @case('crop')
    <path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>
    @break
  @case('rotate-cw')
    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>
    @break
  @case('reset')
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>
    @break
  @case('chevron-down')
    <path d="m6 9 6 6 6-6"/>
    @break
  @case('chevron-right')
    <path d="m9 18 6-6-6-6"/>
    @break
  @case('zoom-in')
    <circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>
    @break
  @case('info')
    <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
    @break
  @case('shield')
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>
    @break
  @case('x')
    <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
    @break
  @case('more-vertical')
    <circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/>
    @break
  @case('bookmark')
    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
    @break
  @case('file-text')
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>
    @break
  @case('alert-circle')
    <circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>
    @break
  @case('trash')
    <path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
    @break
  @case('menu')
    <line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>
    @break
  @case('layers')
    <polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>
    @break
  @case('brush')
    <path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>
    @break
  @case('circle')
    <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>
    @break
  @case('plus')
    <path d="M12 5v14"/><path d="M5 12h14"/>
    @break
  @case('minus')
    <path d="M5 12h14"/>
    @break
  @case('mask-subject')
    <circle cx="12" cy="8.5" r="2.6" stroke-width="1.75"/>
    <path d="M7.8 18.2c.5-2.6 2.1-4 4.2-4s3.7 1.4 4.2 4" stroke-width="1.75"/>
    <path d="M5.2 20c.3-3.6 2-5.6 3.5-6.6a5 5 0 1 1 6.6 0c1.5 1 3.2 3 3.5 6.6" stroke-width="1.45" stroke-dasharray="2.2 2.2"/>
    @break
  @case('mask-sky')
    <rect x="3.5" y="4" width="17" height="16" rx="2.5" stroke-width="1.5" stroke-dasharray="2.4 2.2"/>
    <path d="M4.5 17.5 9.2 12l3.4 3.4 2.4-2.4 4.5 4.5" stroke-width="1.75"/>
    <circle cx="9" cy="8.5" r="1.4" fill="currentColor" stroke="none"/>
    @break
  @case('mask-background')
    <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" stroke-width="1.5" stroke-dasharray="2.4 2.2"/>
    <circle cx="12" cy="9.2" r="2.6" stroke-width="1.75"/>
    <path d="M7.5 19.2c.5-2.8 2.2-4.4 4.5-4.4s4 1.6 4.5 4.4" stroke-width="1.75"/>
    @break
  @case('mask-landscape')
    <path d="M3 17.5c2.2-3.4 4.6-4.8 7.5-4.2 2.2.5 3.6 2 5.5 2.4 1.8.4 3.5-.3 5-2" stroke-width="1.6" stroke-dasharray="2.2 2"/>
    <path d="M3 19.5h18" stroke-width="1.6" stroke-dasharray="2.4 2"/>
    <path d="M8.5 13V8.8" stroke-width="1.75"/>
    <circle cx="8.5" cy="7.2" r="2.6" stroke-width="1.6"/>
    <path d="M14.5 14.8 17.5 10l3 4.8" stroke-width="1.6"/>
    @break
  @case('mask-object')
    <path d="M12 19H5.5a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2H17a2 2 0 0 1 2 2V12" stroke-width="1.55" stroke-dasharray="2.4 2.2"/>
    <path d="M13.5 13.5 20 15.8l-2.8 1.2-1.2 2.8-2.5-6.3Z" stroke-width="1.7"/>
    @break
  @case('mask-linear')
    <rect x="3.5" y="3.5" width="17" height="17" rx="3" stroke-width="1.75"/>
    <rect x="4.5" y="4.5" width="15" height="5" rx="1.2" fill="currentColor" fill-opacity="0.58" stroke="none"/>
    <rect x="4.5" y="9.5" width="15" height="4.5" fill="currentColor" fill-opacity="0.28" stroke="none"/>
    <rect x="4.5" y="14" width="15" height="4" fill="currentColor" fill-opacity="0.1" stroke="none"/>
    @break
  @case('mask-radial')
    <circle cx="12" cy="12" r="8.8" stroke-width="1.75"/>
    <circle cx="12" cy="12" r="6.4" fill="currentColor" fill-opacity="0.24" stroke="none"/>
    <circle cx="12" cy="12" r="3.6" fill="currentColor" fill-opacity="0.58" stroke="none"/>
    @break
  @case('mask-color')
    <path d="M17.2 13.8a6.2 6.2 0 1 1-7-7" stroke-width="1.75"/>
    <path d="M10.5 14.5a3.2 3.2 0 1 1-1-3" stroke-width="1.5" stroke-opacity="0.55"/>
    <path d="m14 10 5.3-5.3a1.8 1.8 0 0 1 2.5 2.5L16.5 12.5" stroke-width="1.75"/>
    <path d="m13 9 3.5 3.5" stroke-width="1.75"/>
    <path d="m14 10-3 3-.8 2.2 2.2-.8 3-3" stroke-width="1.65"/>
    @break
  @case('mask-luminance')
    <circle cx="9.2" cy="14.8" r="3.2" stroke-width="1.7"/>
    <path d="M9.2 9.4v1.2M9.2 19v1.2M3.8 14.8H5M13.4 14.8h1.2M5.4 11l.8.8M12.2 17.8l.8.8M5.4 18.6l.8-.8" stroke-width="1.6"/>
    <path d="m13.8 10.2 5.4-5.4a1.7 1.7 0 0 1 2.4 2.4l-5.4 5.4" stroke-width="1.75"/>
    <path d="m13 9.4 3.2 3.2" stroke-width="1.75"/>
    @break
  @case('mask-depth')
    <path d="M3 19.5 6.8 12h10.4L21 19.5H3Z" stroke-width="1.6"/>
    <path d="M5 15.8h14M9.5 12l-1.5 7.5M14.5 12l1.5 7.5" stroke-width="1.35"/>
    <path d="m13.5 9.5 5-5a1.6 1.6 0 0 1 2.2 2.2l-5 5" stroke-width="1.7"/>
    <path d="m12.8 8.8 3 3" stroke-width="1.7"/>
    @break
  @case('mask-people')
    <circle cx="12" cy="8.5" r="2.8" stroke-width="1.75"/>
    <path d="M7.5 19.5c.4-2.8 2.2-4.5 4.5-4.5s4.1 1.7 4.5 4.5" stroke-width="1.75"/>
    <circle cx="6.2" cy="10.2" r="2" stroke-width="1.55"/>
    <path d="M3 19c.3-2 1.4-3.2 3.2-3.2" stroke-width="1.55"/>
    <circle cx="17.8" cy="10.2" r="2" stroke-width="1.55"/>
    <path d="M21 19c-.3-2-1.4-3.2-3.2-3.2" stroke-width="1.55"/>
    @break
@endswitch
</svg>
