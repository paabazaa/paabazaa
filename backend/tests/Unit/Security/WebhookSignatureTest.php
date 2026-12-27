<?php

namespace Tests\Unit\Security;

use App\Services\WebhookSignature;
use PHPUnit\Framework\TestCase;

class WebhookSignatureTest extends TestCase
{
    private const SECRET = 'whsec_test_secret';

    private function stripeHeader(string $body, int $t, string $secret = self::SECRET): string
    {
        return 't=' . $t . ',v1=' . hash_hmac('sha256', $t . '.' . $body, $secret);
    }

    public function test_stripe_accepts_a_valid_signature(): void
    {
        $body = '{"type":"payment_intent.succeeded"}';
        $this->assertTrue(WebhookSignature::stripe($body, $this->stripeHeader($body, 1000), self::SECRET, 300, 1100));
    }

    public function test_stripe_rejects_wrong_secret_tampered_body_missing_header_and_empty_secret(): void
    {
        $body = '{"a":1}';
        $this->assertFalse(WebhookSignature::stripe($body, $this->stripeHeader($body, 1000, 'other'), self::SECRET, 300, 1000));
        $this->assertFalse(WebhookSignature::stripe($body . ' ', $this->stripeHeader($body, 1000), self::SECRET, 300, 1000));
        $this->assertFalse(WebhookSignature::stripe($body, null, self::SECRET, 300, 1000));
        $this->assertFalse(WebhookSignature::stripe($body, '', self::SECRET, 300, 1000));
        $this->assertFalse(WebhookSignature::stripe($body, $this->stripeHeader($body, 1000, ''), '', 300, 1000));
        $this->assertFalse(WebhookSignature::stripe($body, 'garbage', self::SECRET, 300, 1000));
    }

    public function test_stripe_rejects_replayed_old_and_future_timestamps(): void
    {
        $body = '{"a":1}';
        $this->assertFalse(WebhookSignature::stripe($body, $this->stripeHeader($body, 1000), self::SECRET, 300, 1000 + 301));
        $this->assertFalse(WebhookSignature::stripe($body, $this->stripeHeader($body, 5000), self::SECRET, 300, 1000));
    }

    public function test_stripe_accepts_when_any_of_several_v1_signatures_matches(): void
    {
        $body = '{"a":1}';
        $good = hash_hmac('sha256', '1000.' . $body, self::SECRET);
        $this->assertTrue(WebhookSignature::stripe($body, 't=1000,v1=deadbeef,v1=' . $good, self::SECRET, 300, 1000));
    }

    public function test_paystack_signature(): void
    {
        $body = '{"event":"charge.success","data":{"reference":"PAY_1"}}';
        $sig = hash_hmac('sha512', $body, 'sk_test_x');
        $this->assertTrue(WebhookSignature::paystack($body, $sig, 'sk_test_x'));
        $this->assertTrue(WebhookSignature::paystack($body, strtoupper($sig), 'sk_test_x'));
        $this->assertFalse(WebhookSignature::paystack($body, $sig, 'sk_test_y'));
        $this->assertFalse(WebhookSignature::paystack($body . 'x', $sig, 'sk_test_x'));
        $this->assertFalse(WebhookSignature::paystack($body, null, 'sk_test_x'));
        $this->assertFalse(WebhookSignature::paystack($body, '', 'sk_test_x'));
        $this->assertFalse(WebhookSignature::paystack($body, hash_hmac('sha512', $body, ''), ''));
    }
}
