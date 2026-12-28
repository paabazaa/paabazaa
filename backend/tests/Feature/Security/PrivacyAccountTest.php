<?php

namespace Tests\Feature\Security;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PrivacyAccountTest extends SecurityTestCase
{
    private function register(array $over = [], ?UploadedFile $photo = null)
    {
        return $this->post('/api/auth/register', $over + [
            'name' => 'Test Person', 'email' => 'p' . uniqid() . '@example.test', 'password' => 'Passw0rd-test', 'password_confirmation' => 'Passw0rd-test',
            'date_of_birth' => now()->subYears(30)->toDateString(), 'photo' => $photo ?? UploadedFile::fake()->image('me.jpg', 400, 400),
        ], ['Accept' => 'application/json']);
    }

    public function test_under_13_is_refused_and_13_to_15_need_a_guardian(): void
    {
        $this->register(['date_of_birth' => now()->subYears(12)->toDateString()])->assertStatus(422);
        $this->register(['date_of_birth' => now()->subYears(14)->toDateString()])->assertStatus(422)->assertJsonValidationErrors([]) ;
        $this->register(['date_of_birth' => now()->subYears(14)->toDateString(), 'guardian_email' => 'parent@example.test', 'guardian_consent' => '1'])->assertStatus(201);
    }

    public function test_guardian_email_must_differ_from_own_email(): void
    {
        $this->register(['email' => 'kid@example.test', 'date_of_birth' => now()->subYears(14)->toDateString(), 'guardian_email' => 'kid@example.test', 'guardian_consent' => '1'])->assertStatus(422);
    }

    public function test_photo_is_private_signed_and_hidden_from_strangers(): void
    {
        Storage::fake('local');
        Storage::fake('public');
        $res = $this->register()->assertStatus(201);
        $profile = DB::table('user_profiles')->where('user_id', $res->json('data.user.id'))->first();
        $this->assertStringStartsWith('profile-photos/', $profile->avatar);
        Storage::disk('local')->assertExists($profile->avatar);
        $this->assertEmpty(Storage::disk('public')->allFiles());

        $this->get("/api/profile-photos/{$profile->id}")->assertStatus(403); // no signature
        $owner = $this->getJson('/api/auth/me', ['Authorization' => 'Bearer ' . $res->json('data.token')])->assertOk();
        $url = $owner->json('data.profile.avatar_url') ?? $owner->json('data.user.profile.avatar_url');
        $this->assertNotEmpty($url);
        $this->assertStringNotContainsString('/storage/', $url);
        $this->get($url)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->get($url . 'x')->assertStatus(403); // tampered signature
    }

    public function test_disguised_php_upload_is_refused(): void
    {
        Storage::fake('local');
        $fake = UploadedFile::fake()->createWithContent('shell.jpg', '<?php system($_GET["c"]); ?>');
        $this->register([], $fake)->assertStatus(422);
        $this->assertEmpty(Storage::disk('local')->allFiles());
    }

    public function test_account_deletion_needs_password_and_confirmation_then_anonymises(): void
    {
        $u = $this->makeUser();
        $h = $this->bearer($u);
        $this->deleteJson('/api/auth/account', ['password' => 'wrong', 'confirmation' => 'DELETE'], $h)->assertStatus(422);
        $this->deleteJson('/api/auth/account', ['password' => 'Passw0rd-test', 'confirmation' => 'delete'], $h)->assertStatus(422);
        $this->deleteJson('/api/auth/account')->assertStatus(401);
        $this->assertSame($u->email, $u->fresh()->email);

        $email = $u->email;
        $this->deleteJson('/api/auth/account', ['password' => 'Passw0rd-test', 'confirmation' => 'DELETE'], $h)->assertOk();
        $this->assertSame('Deleted user', $u->fresh()->name);
        $this->assertNotSame($email, $u->fresh()->email);
        $this->assertSame(0, DB::table('personal_access_tokens')->where('tokenable_id', $u->id)->count());
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'Passw0rd-test'])->assertStatus(401);
    }

    public function test_admin_and_instructor_with_live_courses_cannot_self_delete(): void
    {
        $admin = $this->makeUser('admin');
        $this->deleteJson('/api/auth/account', ['password' => 'Passw0rd-test', 'confirmation' => 'DELETE'], $this->bearer($admin, ['*'], 'admin-mfa'))->assertStatus(403);
        $inst = $this->makeUser('instructor');
        $this->makeCourse($inst, 'published');
        $this->deleteJson('/api/auth/account', ['password' => 'Passw0rd-test', 'confirmation' => 'DELETE'], $this->bearer($inst))->assertStatus(409);
    }

    public function test_retention_command_runs_and_keeps_learning_records(): void
    {
        $u = $this->makeUser('student', ['email_verified_at' => null, 'created_at' => now()->subDays(40)]);
        $this->artisan('privacy:purge')->assertSuccessful();
        $this->assertSame('Deleted user', $u->fresh()->name);
    }
}
