@props(['mood' => 'original'])
@php
  $palettes = [
    'original'  => ['sky1' => '#A8C8D8', 'sky2' => '#D4E4DF', 'sun' => '#FFEBA8', 'glow' => '#FFF3C4', 'h1' => '#6D9878', 'h2' => '#447254', 'ground' => '#2F553C'],
    'cozy'      => ['sky1' => '#F0A875', 'sky2' => '#F7CE9E', 'sun' => '#FFF2CF', 'glow' => '#FFE3B0', 'h1' => '#B87249', 'h2' => '#8A4F2F', 'ground' => '#5C341E'],
    'sinematik' => ['sky1' => '#264952', 'sky2' => '#8E7A5F', 'sun' => '#F9C484', 'glow' => '#E9A86B', 'h1' => '#225963', 'h2' => '#173E47', 'ground' => '#0F2A31'],
    'dreamy'    => ['sky1' => '#D3BEF0', 'sky2' => '#F6D9EB', 'sun' => '#FFFFFF', 'glow' => '#F3E8FF', 'h1' => '#B39DDB', 'h2' => '#957CC9', 'ground' => '#7C62B0'],
    'moody'     => ['sky1' => '#303448', 'sky2' => '#5C6178', 'sun' => '#D8D4DF', 'glow' => '#8A8FA6', 'h1' => '#3B3F54', 'h2' => '#252838', 'ground' => '#171924'],
    'segar'     => ['sky1' => '#7EC8E3', 'sky2' => '#C9F0E1', 'sun' => '#FFF4A3', 'glow' => '#E5FFE8', 'h1' => '#6BBF8A', 'h2' => '#449C69', 'ground' => '#2B7A4B'],
    'retro'     => ['sky1' => '#D9B15F', 'sky2' => '#EDD28D', 'sun' => '#FFF2C2', 'glow' => '#F6DF9A', 'h1' => '#B58938', 'h2' => '#8B6523', 'ground' => '#614414'],
  ];
  $p = $palettes[strtolower($mood)] ?? $palettes['original'];
  $uid = 'm' . substr(md5($mood . uniqid('', true)), 0, 8);
@endphp
<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" {{ $attributes->merge(['class' => 'mood-art-svg']) }}>
  <defs>
    <linearGradient id="{{ $uid }}_sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{{ $p['sky1'] }}"/>
      <stop offset="100%" stop-color="{{ $p['sky2'] }}"/>
    </linearGradient>
    <radialGradient id="{{ $uid }}_glow" cx="72%" cy="38%" r="34%">
      <stop offset="0%" stop-color="{{ $p['glow'] }}" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="{{ $p['glow'] }}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="400" height="300" fill="url(#{{ $uid }}_sky)"/>
  <circle cx="288" cy="114" r="95" fill="url(#{{ $uid }}_glow)"/>
  <circle cx="288" cy="114" r="36" fill="{{ $p['sun'] }}"/>
  <path d="M0 225 Q115 168 235 194 T400 182 L400 300 L0 300 Z" fill="{{ $p['h1'] }}"/>
  <path d="M0 242 Q95 212 205 248 T400 232 L400 300 L0 300 Z" fill="{{ $p['h2'] }}"/>
  <rect y="264" width="400" height="36" fill="{{ $p['ground'] }}"/>
</svg>
