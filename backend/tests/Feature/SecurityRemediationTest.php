<?php

namespace Tests\Feature;

use Tests\TestCase;

class SecurityRemediationTest extends TestCase
{
    public function test_stripe_webhook_rejects_an_invalid_signature(): void
    {
        config(['services.stripe.webhook_secret' => 'test-signing-secret']);

        $response = $this->call(
            'POST',
            '/api/payments/webhook/stripe',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => 't=1,v1=invalid'],
            json_encode(['type' => 'payment_intent.succeeded', 'data' => ['object' => []]])
        );

        $response->assertUnauthorized();
    }

    public function test_paystack_webhook_rejects_an_invalid_signature(): void
    {
        config(['services.paystack.secret' => 'test-paystack-secret']);

        $response = $this->call(
            'POST',
            '/api/payments/webhook/paystack',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => str_repeat('0', 128)],
            json_encode(['event' => 'charge.success', 'data' => ['reference' => 'PAY_test']])
        );

        $response->assertUnauthorized();
    }

    public function test_email_verification_rejects_unsigned_links(): void
    {
        $this->getJson('/api/auth/email/verify/1/not-a-valid-hash')
            ->assertForbidden();
    }

    public function test_administrator_mfa_setup_requires_authentication(): void
    {
        $this->postJson('/api/admin/mfa/setup')->assertUnauthorized();
    }

    public function test_coupon_scope_cannot_cross_purchase_types(): void
    {
        $coupon = new \\App\\Models\\Coupon([
            'applies_to' => 'specific_courses',
            'applicable_ids' => [12],
        ]);

        $this->assertTrue($coupon->canApplyTo('course', 12));
        $this->assertFalse($coupon->canApplyTo('learning_path', 12));
        $this->assertFalse($coupon->canApplyTo('course', 13));
    }
}
