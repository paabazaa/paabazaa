<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'code',
        'name',
        'description',
        'discount_type',
        'discount_value',
        'minimum_amount',
        'maximum_discount',
        'applies_to',
        'applicable_ids',
        'usage_limit',
        'usage_limit_per_user',
        'used_count',
        'valid_from',
        'valid_until',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'discount_value' => 'decimal:2',
            'minimum_amount' => 'decimal:2',
            'maximum_discount' => 'decimal:2',
            'applicable_ids' => 'array',
            'valid_from' => 'datetime',
            'valid_until' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function usages(): HasMany
    {
        return $this->hasMany(CouponUsage::class);
    }

    public function isValid(): bool
    {
        if (!$this->is_active) {
            return false;
        }
        if ($this->valid_from && now()->lt($this->valid_from)) {
            return false;
        }
        if ($this->valid_until && now()->gt($this->valid_until)) {
            return false;
        }
        if ($this->usage_limit && $this->used_count >= $this->usage_limit) {
            return false;
        }
        return true;
    }

    public function canApplyTo($type, $id): bool
    {
        if ($this->applies_to === 'all') {
            return true;
        }
        $ids = $this->applicable_ids ?? [];
        return in_array($id, $ids);
    }

    public function calculateDiscount(float $amount): float
    {
        if ($this->discount_type === 'percentage') {
            $discount = $amount * ($this->discount_value / 100);
            if ($this->maximum_discount && $discount > $this->maximum_discount) {
                return $this->maximum_discount;
            }
            return $discount;
        }
        return min($this->discount_value, $amount);
    }

    /**
     * Reserve one redemption for this payment. Atomic: the coupon row is locked, the limits are re-checked
     * under the lock, and (on Postgres) the database enforces the same limits again with its own trigger.
     * Returns false when the coupon is exhausted, expired or already used by this user.
     */
    public function redeem(int $userId, int $paymentId): bool
    {
        try {
            return DB::transaction(function () use ($userId, $paymentId) {
                $locked = static::whereKey($this->id)->lockForUpdate()->first();
                if (!$locked || !$locked->isValid() || !$locked->canUserUse($userId)) {
                    return false;
                }
                CouponUsage::create(['coupon_id' => $locked->id, 'user_id' => $userId, 'payment_id' => $paymentId]);
                $locked->increment('used_count');

                return true;
            });
        } catch (QueryException $e) {
            // 23505 = unique violation (already redeemed), 23514 = limit reached (database trigger)
            if (in_array((string) $e->getCode(), ['23505', '23514'], true)) {
                return false;
            }
            throw $e;
        }
    }

    /** Give the redemption back when a payment fails, is cancelled or never completes. */
    public static function release(int $paymentId): void
    {
        DB::transaction(function () use ($paymentId) {
            $usage = CouponUsage::where('payment_id', $paymentId)->lockForUpdate()->first();
            if (!$usage) {
                return;
            }
            $coupon = static::whereKey($usage->coupon_id)->lockForUpdate()->first();
            $usage->delete();
            if ($coupon && $coupon->used_count > 0) {
                $coupon->decrement('used_count');
            }
        });
    }

    public function getUserUsageCount(int $userId): int
    {
        return $this->usages()->where('user_id', $userId)->count();
    }

    public function canUserUse(int $userId): bool
    {
        return $this->getUserUsageCount($userId) < $this->usage_limit_per_user;
    }
}