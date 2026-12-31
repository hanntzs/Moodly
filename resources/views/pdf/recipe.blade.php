<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; color: #1E1B18; background: #FBF7F1; font-size: 12px; margin: 0; padding: 24px; }
  .card { background: #FFFFFF; border: 1px solid #E8DDCC; border-radius: 14px; padding: 22px 24px; }
  .overline { font-size: 9px; font-weight: bold; letter-spacing: 1.4px; text-transform: uppercase; color: #CC4D2B; margin-bottom: 4px; }
  h1 { font-size: 22px; margin: 0 0 4px 0; color: #1E1B18; }
  .sub { color: #6E665D; margin-bottom: 16px; font-size: 11px; }
  table.imgs { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  table.imgs td { width: 50%; text-align: center; vertical-align: top; padding: 6px; background: #F4EDE2; border: 4px solid #FFFFFF; border-radius: 10px; }
  .imgs img { max-width: 100%; max-height: 210px; border-radius: 8px; }
  .cap { font-weight: bold; margin-top: 6px; font-size: 11px; color: #3D3833; }
  table.v { width: 100%; border-collapse: collapse; margin-top: 10px; }
  table.v th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; color: #6E665D; border-bottom: 1.5px solid #E8DDCC; padding: 7px 6px; }
  table.v td { border-bottom: 1px solid #F4EDE2; padding: 6px; font-size: 11px; }
  .val { font-weight: bold; color: #CC4D2B; }
  .bar { background: #E8DDCC; height: 7px; width: 130px; position: relative; border-radius: 4px; }
  .fill { background: #E8613C; height: 7px; position: absolute; border-radius: 4px; }
  .meta-box { margin-top: 14px; padding: 10px 14px; background: #FCE3D9; border-radius: 10px; color: #1E1B18; font-size: 11px; }
  .foot { margin-top: 18px; color: #A89F94; font-size: 10px; text-align: center; }
</style>
</head>
<body>
@php
  $title = $photo ? $photo->original_name : ($meta['title'] ?? 'foto-moodly');
  $date = $photo ? $photo->updated_at->format('d M Y H:i') : ($meta['date'] ?? now()->format('d M Y H:i'));
  $mode = $photo ? $photo->mode : ($meta['mode'] ?? 'manual');
  $moodName = $photo ? ($photo->mood->name ?? '') : ($meta['mood_name'] ?? '');
  $intensity = $photo ? ($photo->mood_intensity ?? 100) : ($meta['mood_intensity'] ?? 100);
  $vals = $photo ? ($photo->adjustments ?? []) : ($meta['adjustments'] ?? []);
  $cropRatio = $photo ? $photo->crop_ratio : ($meta['crop_ratio'] ?? null);
  $rotation = $photo ? $photo->rotation : ($meta['rotation'] ?? 0);
  $ai = $photo ? ($photo->ai_analysis ?? []) : ($meta['ai_analysis'] ?? []);
  $modeLabel = match ($mode) {
    'otomatis' => 'Otomatis',
    'mood' => 'Mood ' . $moodName,
    default => 'Manual',
  };
@endphp
<div class="card">
  <div class="overline">MOODLY · KARTU RESEP EDIT</div>
  <h1>{{ $title }}</h1>
  <div class="sub">
    {{ $date }} &middot; Gaya: <strong>{{ $modeLabel }}</strong>@if($mode === 'mood') ({{ $intensity }}%)@endif
  </div>

  @if($before || $after)
  <table class="imgs">
    <tr>
      <td>@if($before)<img src="{{ $before }}">@endif<div class="cap">Sebelum (Asli)</div></td>
      <td>@if($after)<img src="{{ $after }}">@endif<div class="cap">Sesudah (Hasil Moodly)</div></td>
    </tr>
  </table>
  @endif

  <table class="v">
    <tr><th>Slider Bahasa Moodly</th><th>Nilai</th><th>Visual</th></tr>
    @foreach($sliders as $key => $rule)
      @php
        $v = (int) ($vals[$key] ?? 0);
        $min = $rule['min'];
        $max = $rule['max'];
        $range = max(1, $max - $min);
        $pos = ($v - $min) / $range * 130;
        $mid = (0 - $min) / $range * 130;
      @endphp
      <tr>
        <td>{{ $rule['label'] }}</td>
        <td class="val">{{ $v > 0 && $min < 0 ? '+'.$v : $v }}</td>
        <td>
          <div class="bar"><div class="fill" style="left:{{ min($pos, $mid) }}px;width:{{ max(abs($pos - $mid), 2) }}px"></div></div>
        </td>
      </tr>
    @endforeach
  </table>

  <div class="meta-box">
    <strong>Geometri &amp; Efek:</strong>
    Rotasi {{ $rotation }}&deg; &middot;
    Rasio {{ $cropRatio ?: 'Asli' }}
    @if(!empty($ai['ai_effects']) && is_array($ai['ai_effects']))
      @foreach($ai['ai_effects'] as $ef)
        @if(($ef['strength'] ?? 0) > 0)
          &middot; {{ $ef['label'] ?? $ef['type'] }} {{ $ef['strength'] }}%
        @endif
      @endforeach
    @else
      @if(!empty($ai['sunlight']) && ($ai['sunlight']['enabled'] ?? true) && ($ai['sunlight']['strength'] ?? 0) > 0)
        &middot; Efek Sinar Matahari {{ $ai['sunlight']['strength'] }}%
      @endif
      @if(!empty($ai['glow']) && (int) $ai['glow'] > 0)
        &middot; Glow Lembut {{ $ai['glow'] }}%
      @endif
    @endif
    @if(!empty($ai['masks']) && is_array($ai['masks']))
      &middot; Masking Lokal ({{ count($ai['masks']) }} area)
    @endif
    @if(!empty($ai['diagnosis']))
      <br><strong>Catatan AI:</strong> {{ $ai['diagnosis'] }}
    @endif
  </div>

  <div class="foot">Dibuat dengan Moodly &middot; Foto bagus, tinggal pilih rasanya. Foto asli tetap utuh (non-destruktif).</div>
</div>
</body>
</html>
