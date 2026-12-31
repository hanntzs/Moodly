<?php

namespace App\Http\Controllers;

use App\Models\Photo;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class GalleryController extends Controller
{
    public function index(Request $request)
    {
        $activeFilter = $request->query('mode');
        $photos = auth()->user()
            ->photos()
            ->with('mood')
            ->mode($activeFilter)
            ->latest('updated_at')
            ->get();

        return view('gallery.index', compact('photos', 'activeFilter'));
    }

    public function show(Photo $photo)
    {
        $this->own($photo);
        $photo->load('mood');

        return view('gallery.show', [
            'photo' => $photo,
            'sliders' => Photo::SLIDERS,
        ]);
    }

    public function destroy(Request $request, Photo $photo)
    {
        $this->own($photo);
        $photo->delete(); // SoftDeletes sesuai migrasi GitHub

        if ($request->expectsJson()) {
            return response()->json(['ok' => true, 'message' => 'Draft foto dihapus.']);
        }

        return redirect()->route('gallery.index')->with('success', 'Draft foto dihapus.');
    }

    public function bulkDestroy(Request $request)
    {
        $data = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer',
        ]);

        $deleted = $request->user()
            ->photos()
            ->whereIn('id', $data['ids'])
            ->delete();

        return redirect()->route('gallery.index')
            ->with('success', "{$deleted} draft foto berhasil dihapus.");
    }

    public function original(Photo $photo)
    {
        $this->own($photo);
        abort_unless(Storage::disk('local')->exists($photo->original_path), 404);

        return Storage::disk('local')->response($photo->original_path);
    }

    public function preview(Photo $photo)
    {
        $this->own($photo);
        $path = $photo->thumbnail_path ?: $photo->original_path;
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path);
    }

    public function history()
    {
        $photos = auth()->user()
            ->photos()
            ->with('mood')
            ->latest('updated_at')
            ->get();

        return view('gallery.history', compact('photos'));
    }

    public function recipe(Photo $photo)
    {
        $this->own($photo);
        $photo->load('mood');
        $disk = Storage::disk('local');
        $b64 = fn (?string $p) => $p && $disk->exists($p)
            ? 'data:'.$disk->mimeType($p).';base64,'.base64_encode($disk->get($p))
            : null;

        $pdf = Pdf::loadView('pdf.recipe', [
            'photo' => $photo,
            'meta' => null,
            'sliders' => Photo::SLIDERS,
            'before' => $b64($photo->original_path),
            'after' => $b64($photo->thumbnail_path ?: $photo->original_path),
        ])->setPaper('a4');

        return $pdf->download('resep-'.Str::slug(pathinfo($photo->original_name, PATHINFO_FILENAME)).'.pdf');
    }

    private function own(Photo $photo): void
    {
        abort_unless($photo->user_id === auth()->id(), 404);
    }
}
