<?php

namespace Tests\Feature;

use App\Models\Mood;
use App\Models\Photo;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MoodlyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake('local');
        $this->withoutVite();
    }

    public function test_github_database_seeder_populates_moods_and_demo_user(): void
    {
        $this->assertSame(6, Mood::count());
        $cozy = Mood::where('slug', 'cozy')->firstOrFail();
        $this->assertSame('#D98B5F', $cozy->color);
        $this->assertSame(18, $cozy->recipe['hangat_dingin']);
        $this->assertSame(9, $cozy->recipeAt(50)['hangat_dingin']);

        $demo = User::where('email', 'demo@moodly.test')->first();
        $this->assertNotNull($demo);
    }

    public function test_public_pages_and_guest_editor(): void
    {
        $this->get('/')->assertOk()->assertSee('tinggal pilih rasanya')->assertSee('Cozy');
        $this->get('/editor')->assertOk()->assertSee('Cozy')->assertSee('Terang')->assertSee('Hangat-Dingin');
        $this->get('/masuk')->assertOk()->assertSee('demo@moodly.test');
        $this->get('/daftar')->assertOk();
    }

    public function test_guarded_routes_redirect_guests(): void
    {
        $this->get('/galeri')->assertRedirect('/masuk');
        $this->get('/preset')->assertRedirect('/masuk');
        $this->post('/editor/simpan')->assertRedirect('/masuk');
    }

    public function test_register_login_logout(): void
    {
        $this->post('/daftar', [
            'name' => 'Budi',
            'email' => 'b@x.test',
            'password' => 'rahasia1',
            'password_confirmation' => 'rahasia1',
        ])->assertRedirect('/galeri');
        $this->assertAuthenticated();

        $this->post('/keluar')->assertRedirect('/');
        $this->post('/masuk', ['email' => 'b@x.test', 'password' => 'salah'])->assertSessionHasErrors('email');
        $this->post('/masuk', ['email' => 'b@x.test', 'password' => 'rahasia1'])->assertRedirect('/galeri');
    }

    public function test_save_update_gallery_privacy_pdf_and_soft_delete(): void
    {
        $user = User::where('email', 'demo@moodly.test')->firstOrFail();
        $other = User::factory()->create();
        $cozy = Mood::where('slug', 'cozy')->firstOrFail();

        $res = $this->actingAs($user)->postJson('/editor/simpan', [
            'original_name' => 'kopi-sore.jpg',
            'mode' => 'mood',
            'mood_id' => $cozy->id,
            'mood_intensity' => 75,
            'adjustments' => json_encode(['terang' => 10, 'ketegasan' => -5, 'hangat_dingin' => 18]),
            'ai_analysis' => json_encode([
                'diagnosis' => 'Cahaya hangat seimbang.',
                'sunlight' => ['enabled' => true, 'x' => 0.2, 'y' => 0.15, 'strength' => 60],
                'glow' => 20,
            ]),
            'crop_ratio' => '4:5',
            'rotation' => 90,
            'original' => UploadedFile::fake()->image('kopi-sore.jpg', 200, 150),
            'thumbnail' => UploadedFile::fake()->image('preview.jpg', 100, 75),
            'width' => 200,
            'height' => 150,
        ])->assertOk()->json();

        $photo = Photo::findOrFail($res['photo_id']);
        $this->assertSame('kopi-sore.jpg', $photo->original_name);
        $this->assertSame('mood', $photo->mode);
        $this->assertSame(75, $photo->mood_intensity);
        $this->assertSame(10, $photo->adjustments['terang']);
        $this->assertSame(0, $photo->adjustments['efek_butiran']); // dinormalisasi Photo::normalizeAdjustments
        $this->assertSame('4:5', $photo->crop_ratio);
        $this->assertSame(90, $photo->rotation);
        Storage::disk('local')->assertExists($photo->original_path);
        Storage::disk('local')->assertExists($photo->thumbnail_path);

        // Perbarui draft yang sama
        $this->actingAs($user)->postJson('/editor/simpan', [
            'photo_id' => $photo->id,
            'mode' => 'manual',
            'adjustments' => json_encode(['efek_butiran' => 25]),
            'rotation' => 0,
        ])->assertOk();

        $photo->refresh();
        $this->assertSame('manual', $photo->mode);
        $this->assertNull($photo->mood_id);
        $this->assertSame(25, $photo->adjustments['efek_butiran']);

        // Halaman galeri, detail, riwayat, buka di editor, resep PDF
        $this->actingAs($user)->get('/galeri')->assertOk()->assertSee('kopi-sore.jpg');
        $this->actingAs($user)->get('/galeri?mode=manual')->assertOk()->assertSee('kopi-sore.jpg');
        $this->actingAs($user)->get("/galeri/{$photo->id}")->assertOk()->assertSee('kopi-sore.jpg');
        $this->actingAs($user)->get("/galeri/{$photo->id}/asli")->assertOk();
        $this->actingAs($user)->get("/galeri/{$photo->id}/preview")->assertOk();
        $this->actingAs($user)->get('/riwayat')->assertOk()->assertSee('kopi-sore.jpg');
        $this->actingAs($user)->get("/editor/foto/{$photo->id}")->assertOk()->assertSee('"original_name":"kopi-sore.jpg"', false);

        $pdf = $this->actingAs($user)->get("/galeri/{$photo->id}/resep.pdf")->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());

        // Privasi: user lain tidak boleh akses
        $this->actingAs($other)->get("/galeri/{$photo->id}")->assertNotFound();
        $this->actingAs($other)->get("/galeri/{$photo->id}/asli")->assertNotFound();
        $this->actingAs($other)->get("/galeri/{$photo->id}/preview")->assertNotFound();
        $this->actingAs($other)->get("/galeri/{$photo->id}/resep.pdf")->assertNotFound();
        $this->actingAs($other)->delete("/galeri/{$photo->id}")->assertNotFound();

        // Soft delete sesuai migrasi GitHub
        $this->actingAs($user)->delete("/galeri/{$photo->id}")->assertRedirect('/galeri');
        $this->assertSoftDeleted('photos', ['id' => $photo->id]);
    }

    public function test_upload_limit_5mb(): void
    {
        $user = User::where('email', 'demo@moodly.test')->firstOrFail();
        $this->actingAs($user)->postJson('/editor/simpan', [
            'mode' => 'otomatis',
            'adjustments' => '{}',
            'original' => UploadedFile::fake()->image('big.jpg')->size(6000),
        ])->assertStatus(422);
    }

    public function test_presets_crud_and_unique_name(): void
    {
        $user = User::where('email', 'demo@moodly.test')->firstOrFail();
        $cozy = Mood::where('slug', 'cozy')->firstOrFail();

        $created = $this->actingAs($user)->postJson('/preset', [
            'name' => 'Kopi Soreku',
            'adjustments' => ['terang' => 8, 'hangat_dingin' => 18],
            'base_mood_id' => $cozy->id,
        ])->assertCreated()->json();

        // Unique constraint per user
        $this->actingAs($user)->postJson('/preset', [
            'name' => 'Kopi Soreku',
            'adjustments' => ['terang' => 5],
        ])->assertStatus(422);

        $this->actingAs($user)->get('/preset')->assertOk()->assertSee('Preset saya')->assertSee('Kopi Soreku');
        $this->actingAs(User::factory()->create())->deleteJson("/preset/{$created['id']}")->assertNotFound();
        $this->actingAs($user)->deleteJson("/preset/{$created['id']}")->assertOk();

        // Hapus massal preset (isolasi per user)
        $p1 = $this->actingAs($user)->postJson('/preset', ['name' => 'Satu', 'adjustments' => ['terang' => 5]])->assertCreated()->json('id');
        $p2 = $this->actingAs($user)->postJson('/preset', ['name' => 'Dua', 'adjustments' => ['terang' => 8]])->assertCreated()->json('id');
        $other = User::factory()->create();
        $otherP = $this->actingAs($other)->postJson('/preset', ['name' => 'Milik Lain', 'adjustments' => ['terang' => 3]])->assertCreated()->json('id');

        $this->actingAs($user)->delete('/preset/hapus-massal', ['ids' => [$p1, $p2, $otherP]])->assertRedirect('/preset');
        $this->assertDatabaseMissing('presets', ['id' => $p1]);
        $this->assertDatabaseMissing('presets', ['id' => $p2]);
        $this->assertDatabaseHas('presets', ['id' => $otherP]);
    }

    public function test_bulk_delete_drafts_respects_ownership(): void
    {
        $user = User::where('email', 'demo@moodly.test')->firstOrFail();
        $other = User::factory()->create();

        $id1 = $this->actingAs($user)->postJson('/editor/simpan', [
            'original_name' => 'satu.jpg',
            'mode' => 'otomatis',
            'adjustments' => '{}',
            'original' => UploadedFile::fake()->image('satu.jpg', 100, 100),
        ])->assertOk()->json('photo_id');

        $id2 = $this->actingAs($user)->postJson('/editor/simpan', [
            'original_name' => 'dua.jpg',
            'mode' => 'manual',
            'adjustments' => '{}',
            'original' => UploadedFile::fake()->image('dua.jpg', 100, 100),
        ])->assertOk()->json('photo_id');

        $otherId = $this->actingAs($other)->postJson('/editor/simpan', [
            'original_name' => 'lain.jpg',
            'mode' => 'manual',
            'adjustments' => '{}',
            'original' => UploadedFile::fake()->image('lain.jpg', 100, 100),
        ])->assertOk()->json('photo_id');

        $this->actingAs($user)->delete('/galeri/hapus-massal', ['ids' => [$id1, $id2, $otherId]])->assertRedirect('/galeri');
        $this->assertSoftDeleted('photos', ['id' => $id1]);
        $this->assertSoftDeleted('photos', ['id' => $id2]);
        $this->assertNotSoftDeleted('photos', ['id' => $otherId]);
    }

    public function test_live_editor_recipe_pdf_and_draft_redirect(): void
    {
        $this->get('/draft')->assertRedirect('/galeri');

        $pdf = $this->postJson('/editor/resep-pdf', [
            'original_name' => 'pantai-sore.jpg',
            'mode' => 'mood',
            'mood_name' => 'Cozy',
            'mood_intensity' => 80,
            'adjustments' => ['terang' => 8, 'hangat_dingin' => 18],
            'crop_ratio' => '4:5',
            'rotation' => 0,
            'ai_analysis' => [
                'diagnosis' => 'Foto hangat alami.',
                'sunlight' => ['enabled' => true, 'x' => 0.16, 'y' => 0.14, 'strength' => 60],
                'glow' => 25,
            ],
        ])->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
    }

    public function test_full_100_adjustments_and_local_masking_persistence_and_pdf(): void
    {
        $user = User::where('email', 'demo@moodly.test')->firstOrFail();

        // Editor menampilkan 12 jenis masking lengkap & tombol rentang penuh 100
        $this->get('/editor')
            ->assertOk()
            ->assertSee('Masking')
            ->assertSee('Rentang Penuh')
            ->assertSee('paneMasking', false)
            ->assertSee('Subjek')
            ->assertSee('Langit')
            ->assertSee('Latar Belakang')
            ->assertSee('Lanskap')
            ->assertSee('Objek')
            ->assertSee('Brush')
            ->assertSee('Gradien Linier')
            ->assertSee('Gradien Radial')
            ->assertSee('Rentang Warna')
            ->assertSee('Rentang Luminans')
            ->assertSee('Rentang Kedalaman')
            ->assertSee('Orang');

        $full100Adjustments = [
            'terang' => 100,
            'ketegasan' => -100,
            'area_paling_terang' => 100,
            'area_paling_gelap' => -100,
            'hangat_dingin' => 100,
            'nuansa_hijau_ungu' => -100,
            'kekuatan_warna' => 100,
            'warna_lembut' => 100,
            'ketajaman' => 100,
            'gelap_di_tepi' => 100,
            'efek_butiran' => 100,
        ];

        $masksPayload = [
            [
                'id' => 'mask-1',
                'type' => 'brush',
                'name' => 'Kuas 1',
                'visible' => true,
                'invert' => false,
                'feather' => 55,
                'strokes' => [['mode' => 'add', 'size' => 0.08, 'feather' => 0.55, 'points' => [[0.4, 0.5], [0.5, 0.5]]]],
                'adjustments' => ['terang' => 100, 'blur' => 0],
            ],
            [
                'id' => 'mask-2',
                'type' => 'radial',
                'name' => 'Lingkaran Fokus 2',
                'visible' => true,
                'invert' => true,
                'feather' => 60,
                'x' => 0.5,
                'y' => 0.5,
                'radius' => 42,
                'adjustments' => ['blur' => 100, 'terang' => -40],
            ],
        ];

        $res = $this->actingAs($user)->postJson('/editor/simpan', [
            'original_name' => 'potret-masking.jpg',
            'mode' => 'manual',
            'adjustments' => json_encode($full100Adjustments),
            'ai_analysis' => json_encode(['masks' => $masksPayload]),
            'original' => UploadedFile::fake()->image('potret-masking.jpg', 240, 180),
            'thumbnail' => UploadedFile::fake()->image('preview.jpg', 120, 90),
            'width' => 240,
            'height' => 180,
        ])->assertOk()->json();

        $photo = Photo::findOrFail($res['photo_id']);
        $this->assertSame(100, $photo->adjustments['terang']);
        $this->assertSame(-100, $photo->adjustments['ketegasan']);
        $this->assertSame(100, $photo->adjustments['ketajaman']);
        $this->assertSame(100, $photo->adjustments['gelap_di_tepi']);
        $this->assertSame(100, $photo->adjustments['efek_butiran']);
        $this->assertCount(2, $photo->ai_analysis['masks'] ?? []);

        // Detail draft menampilkan ringkasan Masking Lokal & resep PDF berhasil dirender
        $this->actingAs($user)->get("/galeri/{$photo->id}")
            ->assertOk()
            ->assertSee('Masking Lokal:')
            ->assertSee('2 area');

        $pdf = $this->actingAs($user)->get("/galeri/{$photo->id}/resep.pdf")->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
    }
}
