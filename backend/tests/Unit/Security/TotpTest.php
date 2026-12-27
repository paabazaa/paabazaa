<?php

namespace Tests\Unit\Security;

use App\Services\Totp;
use PHPUnit\Framework\TestCase;

class TotpTest extends TestCase
{
    /** RFC 6238 appendix B secret "12345678901234567890" */
    private string $secret;

    protected function setUp(): void
    {
        $this->secret = Totp::base32Encode('12345678901234567890');
    }

    public function test_matches_the_rfc_6238_test_vectors(): void
    {
        $this->assertSame('287082', Totp::codeForStep($this->secret, intdiv(59, 30)));
        $this->assertSame('081804', Totp::codeForStep($this->secret, intdiv(1111111109, 30)));
        $this->assertSame('005924', Totp::codeForStep($this->secret, intdiv(1234567890, 30)));
        $this->assertSame('279037', Totp::codeForStep($this->secret, intdiv(2000000000, 30)));
    }

    public function test_base32_round_trip(): void
    {
        $raw = random_bytes(20);
        $this->assertSame($raw, Totp::base32Decode(Totp::base32Encode($raw)));
        $this->assertSame('', Totp::base32Decode('not*base32'));
    }

    public function test_verify_accepts_current_and_adjacent_steps_only(): void
    {
        $now = 1234567890;
        $step = intdiv($now, 30);
        $this->assertSame($step, Totp::verify($this->secret, Totp::codeForStep($this->secret, $step), $now));
        $this->assertSame($step - 1, Totp::verify($this->secret, Totp::codeForStep($this->secret, $step - 1), $now));
        $this->assertNull(Totp::verify($this->secret, Totp::codeForStep($this->secret, $step - 3), $now));
        $this->assertNull(Totp::verify($this->secret, Totp::codeForStep($this->secret, $step + 3), $now));
    }

    public function test_verify_refuses_replay_of_a_used_step(): void
    {
        $now = 1234567890;
        $step = intdiv($now, 30);
        $code = Totp::codeForStep($this->secret, $step);
        $this->assertSame($step, Totp::verify($this->secret, $code, $now));
        $this->assertNull(Totp::verify($this->secret, $code, $now, 1, $step));
    }

    public function test_verify_rejects_malformed_codes(): void
    {
        foreach (['', '12345', '1234567', 'abcdef', '12 34 5', "000000'--"] as $bad) {
            $this->assertNull(Totp::verify($this->secret, $bad, 1234567890));
        }
        $this->assertNull(Totp::verify('', '123456', 1234567890));
    }

    public function test_uri_is_scannable_format(): void
    {
        $uri = Totp::uri('ABC234', 'admin@example.test', 'LearnHub');
        $this->assertStringStartsWith('otpauth://totp/LearnHub%3Aadmin%40example.test?secret=ABC234', $uri);
    }
}
