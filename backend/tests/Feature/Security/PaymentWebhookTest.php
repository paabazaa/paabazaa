<?php

namespace Tests\Feature\Security;

use App\Models\Payment;
use App\Services\PaymentGateway;
use Illuminate\Support\Facades\DB;
use Mockery;

/**
 * The provider's answer is replaced by a test double here ONLY to exercise our verification logic.
 * Production code always asks the real provider (see PaymentGateway); nothing here is shipped.
 */
class PaymentWebhookTest extends SecurityTestCase
{
    private const SECRET = 'whsec_test_secret';

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.stripe.webhook_secret' => self::SECRET, 'services.paystack.secret' => 'sk_test_paystack']);
    }

    private function pendingPayment(float $amount = 49.99): array
    {
        $student = $this->makeUser();
        $course = $this->makeCourse($this->makeUser('instructor'));
        $payment = Payment::forceCreate([
            'payment_reference' => 'PAY-' . uniqid(), 'user_id' => $student->id, 'course_id' => $course, 'type' => 'course_purchase',
            'amount' => $amount, 'currency' => 'USD', 'gateway' => 'stripe', 'status' => 'pending',
        ]);
        return [$payment, $student, $course];
    }

    private function stripeCall(Payment $p, string $type = 'payment_intent.succeeded', ?string $sig = null)
    {
        $body = json_encode(['type' => $type, 'data' => ['object' => ['id' => 'pi_1', 'metadata' => ['payment_reference' => $p->payment_reference]]]]);
        $t = time();
        $sig ??= "t=$t,v1=" . hash_hmac('sha256', "$t.$body", self::SECRET);
        return $this->call('POST', '/api/payments/webhook/stripe', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => $sig], $body);
    }

    private function providerSays(?array $report): void
    {
        $this->app->instance(PaymentGateway::class, Mockery::mock(PaymentGateway::class, function ($m) use ($report) {
            $m->shouldReceive('fetchStripeIntent')->andReturn($report);
        }));
    }

    private function goodReport(Payment $p, array $over = []): array
    {
        return $over + ['id' => 'pi_1', 'status' => 'succeeded', 'amount_received' => 4999, 'currency' => 'usd', 'metadata' => ['payment_reference' => $p->payment_reference]];
    }

    public function test_forged_unsigned_webhook_is_rejected_and_nothing_is_granted(): void
    {
        [$p, $student, $course] = $this->pendingPayment();
        $this->providerSays($this->goodReport($p));
        $this->stripeCall($p, 'payment_intent.succeeded', 't=' . time() . ',v1=' . str_repeat('0', 64))->assertStatus(400);
        $this->call('POST', '/api/payments/webhook/stripe', [], [], [], ['CONTENT_TYPE' => 'application/json'], '{"type":"payment_intent.succeeded"}')->assertStatus(400);
        $this->assertSame('pending', $p->fresh()->status);
        $this->assertSame(0, DB::table('enrollments')->where('user_id', $student->id)->count());
    }

    public function test_old_signed_request_is_a_replay_and_is_rejected(): void
    {
        [$p] = $this->pendingPayment();
        $body = '{"type":"payment_intent.succeeded"}';
        $t = time() - 3600;
        $sig = "t=$t,v1=" . hash_hmac('sha256', "$t.$body", self::SECRET);
        $this->call('POST', '/api/payments/webhook/stripe', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => $sig], $body)->assertStatus(400);
    }

    public function test_amount_mismatch_never_completes_the_payment(): void
    {
        [$p, $student] = $this->pendingPayment();
        $this->providerSays($this->goodReport($p, ['amount_received' => 100]));
        $this->stripeCall($p)->assertOk();
        $this->assertNotSame('completed', $p->fresh()->status);
        $this->assertSame(0, DB::table('enrollments')->where('user_id', $student->id)->count());
    }

    public function test_provider_saying_not_succeeded_never_completes(): void
    {
        [$p] = $this->pendingPayment();
        $this->providerSays($this->goodReport($p, ['status' => 'requires_payment_method']));
        $this->stripeCall($p)->assertOk();
        $this->assertNotSame('completed', $p->fresh()->status);
    }

    public function test_matching_provider_record_completes_and_enrols_once(): void
    {
        [$p, $student, $course] = $this->pendingPayment();
        $this->providerSays($this->goodReport($p));
        $this->stripeCall($p)->assertOk();
        $this->stripeCall($p)->assertOk(); // provider retry
        $this->assertSame('completed', $p->fresh()->status);
        $this->assertSame(1, DB::table('enrollments')->where('user_id', $student->id)->where('course_id', $course)->count());
    }

    public function test_a_failure_event_cannot_undo_a_completed_payment(): void
    {
        [$p] = $this->pendingPayment();
        $this->providerSays($this->goodReport($p));
        $this->stripeCall($p)->assertOk();
        $this->stripeCall($p, 'payment_intent.payment_failed')->assertOk();
        $this->assertSame('completed', $p->fresh()->status);
    }

    public function test_paystack_webhook_needs_a_valid_signature(): void
    {
        $body = '{"event":"charge.success","data":{"reference":"x"}}';
        $this->call('POST', '/api/payments/webhook/paystack', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => 'bad'], $body)->assertStatus(400);
        $sig = hash_hmac('sha512', $body, 'sk_test_paystack');
        $this->call('POST', '/api/payments/webhook/paystack', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => $sig], $body)->assertOk();
    }

    public function test_unconfigured_secret_refuses_everything(): void
    {
        config(['services.stripe.webhook_secret' => '']);
        [$p] = $this->pendingPayment();
        $this->stripeCall($p, 'payment_intent.succeeded', 't=' . time() . ',v1=' . hash_hmac('sha256', time() . '.x', ''))->assertStatus(400);
    }
}
