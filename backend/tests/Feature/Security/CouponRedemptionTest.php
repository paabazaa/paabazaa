<?php

namespace Tests\Feature\Security;

use App\Models\Coupon;
use App\Models\Payment;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

class CouponRedemptionTest extends SecurityTestCase
{
    private function coupon(array $over = []): Coupon
    {
        return Coupon::forceCreate($over + [
            'code' => 'T' . strtoupper(uniqid()), 'name' => 't', 'discount_type' => 'percentage', 'discount_value' => 10,
            'usage_limit' => 1, 'usage_limit_per_user' => 1, 'is_active' => true,
        ]);
    }

    private function payment(int $userId): int
    {
        $course = $this->makeCourse($this->makeUser('instructor'));
        return Payment::forceCreate([
            'payment_reference' => 'PAY-' . uniqid(), 'user_id' => $userId, 'course_id' => $course, 'type' => 'course_purchase',
            'amount' => 10, 'currency' => 'USD', 'gateway' => 'stripe', 'status' => 'pending',
        ])->id;
    }

    public function test_total_usage_limit_is_enforced(): void
    {
        $c = $this->coupon();
        $a = $this->makeUser();
        $b = $this->makeUser();
        $this->assertTrue($c->redeem($a->id, $this->payment($a->id)));
        $this->assertFalse($c->fresh()->redeem($b->id, $this->payment($b->id)));
        $this->assertSame(1, $c->fresh()->used_count);
    }

    public function test_one_user_cannot_use_a_single_use_coupon_twice(): void
    {
        $c = $this->coupon(['usage_limit' => 10]);
        $u = $this->makeUser();
        $this->assertTrue($c->redeem($u->id, $this->payment($u->id)));
        $this->assertFalse($c->fresh()->redeem($u->id, $this->payment($u->id)));
    }

    public function test_release_gives_the_use_back(): void
    {
        $c = $this->coupon();
        $u = $this->makeUser();
        $pid = $this->payment($u->id);
        $this->assertTrue($c->redeem($u->id, $pid));
        Coupon::release($pid);
        $this->assertSame(0, $c->fresh()->used_count);
        $this->assertTrue($c->fresh()->redeem($u->id, $this->payment($u->id)));
    }

    public function test_database_refuses_bad_coupon_values(): void
    {
        $this->expectException(QueryException::class);
        $this->coupon(['discount_value' => 150]); // percentage over 100
    }

    public function test_inactive_or_expired_coupon_is_refused(): void
    {
        $u = $this->makeUser();
        $off = $this->coupon(['is_active' => false]);
        $old = $this->coupon(['valid_until' => now()->subDay()]);
        $this->assertFalse($off->redeem($u->id, $this->payment($u->id)));
        $this->assertFalse($old->redeem($u->id, $this->payment($u->id)));
        $this->assertSame(0, DB::table('coupon_usages')->where('user_id', $u->id)->count());
    }
}
