<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\EditorController;
use App\Http\Controllers\GalleryController;
use App\Http\Controllers\PresetController;
use App\Models\Mood;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;

Route::get('/', function () {
    $moods = Schema::hasTable('moods')
        ? Mood::orderBy('sort_order')->get()
        : collect();

    return view('home', compact('moods'));
})->name('home');

Route::get('/editor', [EditorController::class, 'index'])->name('editor');
Route::post('/editor/resep-pdf', [EditorController::class, 'recipePdf'])->name('editor.recipePdf');
Route::redirect('/draft', '/galeri');

Route::middleware('guest')->group(function () {
    Route::get('/masuk', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/masuk', [AuthController::class, 'login']);
    Route::get('/daftar', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/daftar', [AuthController::class, 'register']);
});

Route::middleware('auth')->group(function () {
    Route::post('/keluar', [AuthController::class, 'logout'])->name('logout');

    Route::post('/editor/simpan', [EditorController::class, 'save'])->name('editor.save');
    Route::get('/editor/foto/{photo}', [EditorController::class, 'open'])->name('editor.open');

    Route::get('/galeri', [GalleryController::class, 'index'])->name('gallery.index');
    Route::delete('/galeri/hapus-massal', [GalleryController::class, 'bulkDestroy'])->name('gallery.bulkDestroy');
    Route::get('/galeri/{photo}', [GalleryController::class, 'show'])->name('gallery.show');
    Route::delete('/galeri/{photo}', [GalleryController::class, 'destroy'])->name('gallery.destroy');
    Route::get('/galeri/{photo}/asli', [GalleryController::class, 'original'])->name('gallery.original');
    Route::get('/galeri/{photo}/preview', [GalleryController::class, 'preview'])->name('gallery.preview');
    Route::get('/galeri/{photo}/resep.pdf', [GalleryController::class, 'recipe'])->name('gallery.recipe');
    Route::get('/riwayat', [GalleryController::class, 'history'])->name('history');

    Route::get('/preset', [PresetController::class, 'index'])->name('presets.index');
    Route::post('/preset', [PresetController::class, 'store'])->name('presets.store');
    Route::delete('/preset/hapus-massal', [PresetController::class, 'bulkDestroy'])->name('presets.bulkDestroy');
    Route::delete('/preset/{preset}', [PresetController::class, 'destroy'])->name('presets.destroy');
});
