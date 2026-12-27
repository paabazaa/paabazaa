<?php

namespace Tests\Feature\Security;

use App\Services\Totp;
use Illuminate\Support\Facades\Crypt;

class AdminMfaTest extends SecurityTestCase
{
    public function test_admin_login_with_password_only_gets_a_limited_token(): void
    {
        $admin = $this->makeUser('admin');
        $res = $this->postJson('/api/auth/login', ['email' => $admin->email, 'password' => 'Passw0rd-test'])->assertOk();
        $token = $res->json('data.mfa_token');
        $this->assertNotEmpty($token);
        $this->assertTrue($res->json('data.mfa_setup_required') === true || $res->json('data.mfa_required') === true);
        $this->getJson('/api/admin/coupons', ['Authorization' => "Bearer $token"])->assertStatus(403);
        $this->getJson('/api/auth/me', ['Authorization' => "Bearer $token"])->assertStatus(403);
    }

    public function test_an_ordinary_full_token_without_mfa_cannot_use_admin_routes(): void
    {
        $admin = $this->makeUser('admin');
        $this->getJson('/api/admin/coupons', $this->bearer($admin, ['*'], 'auth-token'))->assertStatus(403)->assertJsonPath('mfa_required', true);
    }

    public function test_non_admins_cannot_use_admin_routes(): void
    {
        $this->getJson('/api/admin/coupons', $this->bearer($this->makeUser('student')))->assertStatus(403);
        $this->getJson('/api/admin/coupons')->assertStatus(401);
    }

    public function test_full_flow_setup_confirm_then_verify_with_replay_refused(): void
    {
        $admin = $this->makeUser('admin');
        $login = $this->postJson('/api/auth/login', ['email' => $admin->email, 'password' => 'Passw0rd-test'])->assertOk();
        $h = ['Authorization' => 'Bearer ' . $login->json('data.mfa_token')];

        $secret = $this->postJson('/api/auth/mfa/setup', [], $h)->assertOk()->json('data.secret');
        $this->postJson('/api/auth/mfa/confirm', ['code' => '000000'], $h)->assertStatus(422);
        $confirm = $this->postJson('/api/auth/mfa/confirm', ['code' => Totp::codeForStep($secret, intdiv(time(), 30))], $h)->assertOk();
        $this->assertCount(8, $confirm->json('data.recovery_codes'));
        $this->getJson('/api/admin/coupons', ['Authorization' => 'Bearer ' . $confirm->json('data.token')])->assertOk();

        // second login: the same TOTP step cannot be used again
        $login2 = $this->postJson('/api/auth/login', ['email' => $admin->email, 'password' => 'Passw0rd-test'])->assertOk();
        $this->assertTrue($login2->json('data.mfa_required'));
        $h2 = ['Authorization' => 'Bearer ' . $login2->json('data.mfa_token')];
        $this->postJson('/api/auth/mfa/verify', ['code' => Totp::codeForStep($secret, intdiv(time(), 30))], $h2)->assertStatus(422);
        // a recovery code works once
        $rc = $confirm->json('data.recovery_codes')[0];
        $this->postJson('/api/auth/mfa/verify', ['recovery_code' => $rc], $h2)->assertOk();
    }
}
