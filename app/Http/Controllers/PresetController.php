<?php

namespace App\Http\Controllers;

use App\Models\Photo;
use App\Models\Preset;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PresetController extends Controller
{
    public function index()
    {
        $presets = auth()->user()->presets()->with('baseMood')->latest()->get();
        $sliders = Photo::SLIDERS;

        return view('presets.index', compact('presets', 'sliders'));
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => [
                'required',
                'string',
                'max:50',
                Rule::unique('presets', 'name')->where('user_id', $user->id),
            ],
            'adjustments' => 'required|array',
            'base_mood_id' => 'nullable|exists:moods,id',
        ], [
            'name.unique' => 'Nama preset ini sudah pernah dipakai. Pilih nama lain.',
        ]);

        $preset = $user->presets()->create([
            'name' => $data['name'],
            'adjustments' => Photo::normalizeAdjustments($data['adjustments']),
            'base_mood_id' => $data['base_mood_id'] ?? null,
        ]);

        return response()->json($preset->load('baseMood'), 201);
    }

    public function destroy(Request $request, Preset $preset)
    {
        abort_unless($preset->user_id === auth()->id(), 404);
        $preset->delete();

        if ($request->expectsJson()) {
            return response()->json(['ok' => true]);
        }

        return redirect()->route('presets.index')->with('success', 'Preset dihapus.');
    }

    public function bulkDestroy(Request $request)
    {
        $data = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer',
        ]);

        $deleted = $request->user()
            ->presets()
            ->whereIn('id', $data['ids'])
            ->delete();

        return redirect()->route('presets.index')
            ->with('success', "{$deleted} preset berhasil dihapus.");
    }
}
