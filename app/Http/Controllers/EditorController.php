<?php

namespace App\Http\Controllers;

use App\Models\Mood;
use App\Models\Photo;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class EditorController extends Controller
{
    public const SLIDER_HINTS = [
        'terang' => 'Mengatur seberapa terang foto secara keseluruhan.',
        'ketegasan' => 'Jarak antara bagian terang dan gelap. Tinggi: lebih tegas, rendah: lebih lembut.',
        'area_paling_terang' => 'Mengatur bagian yang paling terang saja, misalnya langit. Turunkan jika terlalu silau.',
        'area_paling_gelap' => 'Mengatur bagian yang paling gelap saja. Naikkan untuk membuka detail yang tersembunyi.',
        'hangat_dingin' => 'Geser ke kanan untuk nuansa hangat (kekuningan), ke kiri untuk dingin (kebiruan).',
        'nuansa_hijau_ungu' => 'Koreksi warna halus: kiri lebih hijau, kanan lebih ungu/pink.',
        'kekuatan_warna' => 'Seberapa pekat semua warna. Paling kiri jadi hitam-putih.',
        'warna_lembut' => 'Menguatkan warna yang masih pucat tanpa membuat warna yang sudah kuat jadi berlebihan.',
        'ketajaman' => 'Membuat detail dan tepi objek lebih jelas.',
        'gelap_di_tepi' => 'Menggelapkan pinggir foto agar mata tertuju ke tengah.',
        'efek_butiran' => 'Menambah butiran halus seperti foto film.',
    ];

    public const NATURAL_CAPS = [
        'terang' => 28,
        'ketegasan' => 25,
        'area_paling_terang' => 35,
        'area_paling_gelap' => 35,
        'hangat_dingin' => 25,
        'nuansa_hijau_ungu' => 18,
        'kekuatan_warna' => 25,
        'warna_lembut' => 28,
        'ketajaman' => 25,
        'gelap_di_tepi' => 35,
        'efek_butiran' => 35,
    ];

    public static function sliderCatalog(): array
    {
        $catalog = [];
        foreach (Photo::SLIDERS as $key => $meta) {
            $catalog[] = [
                'key' => $key,
                'name' => $meta['label'],
                'min' => $meta['min'],
                'max' => $meta['max'],
                'default' => 0,
                'hint' => self::SLIDER_HINTS[$key] ?? '',
            ];
        }

        return $catalog;
    }

    /** Editor kosong atau dari query landing/preset (tamu maupun user). */
    public function index(Request $request)
    {
        $rawMode = $request->query('mode');
        if ($rawMode === 'auto') {
            $rawMode = 'otomatis';
        }

        return view('editor', $this->payload() + [
            'initial' => [
                'mode' => in_array($rawMode, Photo::MODES, true) ? $rawMode : null,
                'mood' => $request->query('mood'),
                'preset' => $request->query('preset') ? (int) $request->query('preset') : null,
                'upload' => $request->boolean('upload'),
            ],
        ]);
    }

    /** Buka draft foto dari Draft Foto Saya. */
    public function open(Photo $photo)
    {
        abort_unless($photo->user_id === auth()->id(), 404);
        $photo->load('mood');

        return view('editor', $this->payload() + [
            'photo' => $photo,
            'initial' => null,
        ]);
    }

    private function payload(): array
    {
        return [
            'sliders' => collect(self::sliderCatalog()),
            'moods' => Mood::orderBy('sort_order')->get(),
            'rules' => self::NATURAL_CAPS,
            'presets' => auth()->check()
                ? auth()->user()->presets()->with('baseMood')->latest()->get()
                : collect(),
        ];
    }

    /** Simpan draft foto baru atau perbarui draft foto milik user (non-destruktif). */
    public function save(Request $request)
    {
        $data = $request->validate([
            'photo_id' => 'nullable|integer',
            'original_name' => 'nullable|string|max:160',
            'original' => 'nullable|image|max:5120',
            'thumbnail' => 'nullable|image|max:2048',
            'mode' => 'required|in:otomatis,mood,manual',
            'mood_id' => 'nullable|exists:moods,id',
            'mood_intensity' => 'nullable|integer|min:0|max:100',
            'adjustments' => 'required|json',
            'ai_analysis' => 'nullable|json',
            'crop_ratio' => 'nullable|in:1:1,4:5,9:16',
            'rotation' => 'nullable|integer|min:-360|max:360',
            'width' => 'nullable|integer|min:1|max:65535',
            'height' => 'nullable|integer|min:1|max:65535',
        ]);

        $user = $request->user();
        $adjustments = Photo::normalizeAdjustments(json_decode($data['adjustments'], true) ?: []);
        $aiAnalysis = isset($data['ai_analysis']) ? (json_decode($data['ai_analysis'], true) ?: null) : null;
        $moodId = $data['mode'] === 'mood' ? ($data['mood_id'] ?? null) : null;
        $moodIntensity = $data['mode'] === 'mood' ? ($data['mood_intensity'] ?? 100) : null;
        $rotation = ((int) ($data['rotation'] ?? 0)) % 360;

        $thumbnailPath = $request->hasFile('thumbnail')
            ? $request->file('thumbnail')->store("previews/{$user->id}", 'local')
            : null;

        if (! empty($data['photo_id'])) {
            $photo = $user->photos()->findOrFail($data['photo_id']);

            if ($thumbnailPath && $photo->thumbnail_path) {
                Storage::disk('local')->delete($photo->thumbnail_path);
            }

            $photo->update([
                'original_name' => ($data['original_name'] ?? null) ?: $photo->original_name,
                'thumbnail_path' => $thumbnailPath ?? $photo->thumbnail_path,
                'mode' => $data['mode'],
                'mood_id' => $moodId,
                'mood_intensity' => $moodIntensity,
                'adjustments' => $adjustments,
                'ai_analysis' => $aiAnalysis,
                'crop_ratio' => $data['crop_ratio'] ?? null,
                'rotation' => $rotation,
            ]);
        } else {
            abort_unless($request->hasFile('original'), 422, 'Foto asli wajib diunggah.');
            $file = $request->file('original');
            $dims = @getimagesize($file->getRealPath());
            $width = (int) ($data['width'] ?? ($dims[0] ?? 1200));
            $height = (int) ($data['height'] ?? ($dims[1] ?? 900));

            $photo = $user->photos()->create([
                'original_name' => ($data['original_name'] ?? null) ?: $file->getClientOriginalName(),
                'original_path' => $file->store("photos/{$user->id}", 'local'),
                'thumbnail_path' => $thumbnailPath,
                'mime_type' => $file->getMimeType() ?: 'image/jpeg',
                'size' => $file->getSize(),
                'width' => max(1, min(65535, $width)),
                'height' => max(1, min(65535, $height)),
                'mode' => $data['mode'],
                'mood_id' => $moodId,
                'mood_intensity' => $moodIntensity,
                'adjustments' => $adjustments,
                'ai_analysis' => $aiAnalysis,
                'crop_ratio' => $data['crop_ratio'] ?? null,
                'rotation' => $rotation,
            ]);
        }

        return response()->json([
            'photo_id' => $photo->id,
            'message' => 'Tersimpan ke Draft Foto Saya.',
        ]);
    }

    /** Ekspor kartu Resep Edit (PDF) langsung dari Editor (tamu maupun user). */
    public function recipePdf(Request $request)
    {
        $data = $request->validate([
            'original_name' => 'nullable|string|max:160',
            'mode' => 'required|in:otomatis,mood,manual',
            'mood_name' => 'nullable|string|max:60',
            'mood_intensity' => 'nullable|integer|min:0|max:100',
            'adjustments' => 'required|array',
            'crop_ratio' => 'nullable|string|max:10',
            'rotation' => 'nullable|integer',
            'ai_analysis' => 'nullable|array',
            'before' => 'nullable|string',
            'after' => 'nullable|string',
        ]);

        $title = $data['original_name'] ?: 'foto-moodly';
        $safeImg = fn (?string $img) => $img && str_starts_with($img, 'data:image/') ? $img : null;

        $pdf = Pdf::loadView('pdf.recipe', [
            'photo' => null,
            'meta' => [
                'title' => $title,
                'date' => now()->format('d M Y H:i'),
                'mode' => $data['mode'],
                'mood_name' => $data['mood_name'] ?? null,
                'mood_intensity' => $data['mood_intensity'] ?? 100,
                'adjustments' => Photo::normalizeAdjustments($data['adjustments']),
                'crop_ratio' => $data['crop_ratio'] ?? null,
                'rotation' => (int) ($data['rotation'] ?? 0),
                'ai_analysis' => $data['ai_analysis'] ?? [],
            ],
            'sliders' => Photo::SLIDERS,
            'before' => $safeImg($data['before'] ?? null),
            'after' => $safeImg($data['after'] ?? null),
        ])->setPaper('a4');

        return $pdf->download('resep-'.Str::slug(pathinfo($title, PATHINFO_FILENAME)).'.pdf');
    }
}
