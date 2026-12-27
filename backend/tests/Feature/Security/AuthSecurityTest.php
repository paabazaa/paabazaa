<?php

namespace Tests\Feature\Security;

use Illuminate\Support\Facades\URL;

class AuthSecurityTest extends SecurityTestCase
{
    public function test_login_is_throttled(): void
    {
        $email = 'nobody-' . uniqid() . '@example.test';
        $codes = [];
        for ($i = 0; $i < 8; $i++) {
            $codes[] = $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'x'])->status();
        }
        $this->assertContains(429, $codes);
        $this->assertSame(401, $codes[0]);
    }

    public function test_unknown_user_and_wrong_password_look_identical(): void
    {
        $u = $this->makeUser();
        $a = $this->postJson('/api/auth/login', ['email' => $u->email, 'password' => 'wrong-pass1']);
        $b = $this->postJson('/api/auth/login', ['email' => 'ghost-' . uniqid() . '@example.test', 'password' => 'wrong-pass1']);
        $this->assertSame($a->status(), $b->status());
        $this->assertSame($a->json('message'), $b->json('message'));
    }

    public function test_forgot_password_does_not_reveal_whether_the_email_exists(): void
    {
        $u = $this->makeUser();
        $a = $this->postJson('/api/auth/forgot-password', ['email' => $u->email]);
        $b = $this->postJson('/api/auth/forgot-password', ['email' => 'ghost-' . uniqid() . '@example.test']);
        $this->assertSame($a->status(), $b->status());
        $this->assertSame($a->json('message'), $b->json('message'));
    }

    public function test_email_verification_needs_a_valid_signature_and_matching_hash(): void
    {
        $u = $this->makeUser('student', ['email_verified_at' => null]);
        $this->get("/api/auth/email/verify/{$u->id}/" . sha1($u->email))->assertStatus(403); // unsigned

        $bad = URL::temporarySignedRoute('verification.verify', now()->addMinutes(10), ['id' => $u->id, 'hash' => sha1('other@example.test')]);
        $this->get($bad);
        $this->assertNull($u->fresh()->email_verified_at);

        $good = URL::temporarySignedRoute('verification.verify', now()->addMinutes(10), ['id' => $u->id, 'hash' => sha1($u->email)]);
        $this->get($good);
        $this->assertNotNull($u->fresh()->email_verified_at);
    }

    public function test_unverified_user_cannot_log_in(): void
    {
        $u = $this->makeUser('student', ['email_verified_at' => null]);
        $this->postJson('/api/auth/login', ['email' => $u->email, 'password' => 'Passw0rd-test'])
            ->assertStatus(403)->assertJsonPath('requires_verification', true);
    }

    public function test_tokens_expire(): void
    {
        $u = $this->makeUser();
        $this->postJson('/api/auth/login', ['email' => $u->email, 'password' => 'Passw0rd-test'])->assertOk();
        $this->assertNotNull($u->tokens()->first()->expires_at);
    }

    public function test_weak_password_is_refused_on_register(): void
    {
        $this->postJson('/api/auth/register', ['name' => 'A', 'email' => 'a' . uniqid() . '@example.test', 'password' => 'short', 'password_confirmation' => 'short'])
            ->assertStatus(422);
    }
}
