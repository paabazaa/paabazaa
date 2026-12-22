<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    use HasFactory;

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
        if ($this->usage_limit) {
            $pendingUses = Payment::where('status', 'pending')
                ->whereJsonContains('metadata->coupon_code', $this->code)
                ->count();

            if (($this->used_count + $pendingUses) >= $this->usage_limit) {
                return false;
            }
        }
        return true;
    }

    public function canApplyTo($type, $id): bool
    {
        if ($this->applies_to === 'all') {
            return true;
        }

        $expectedScope = match ($type) {
            'course' => 'specific_courses',
            'learning_path' => 'specific_paths',
            'subscription' => 'subscriptions',
            default => null,
        };

        if (!$expectedScope || $this->applies_to !== $expectedScope || $id === null) {
            return false;
        }

        $ids = array_map('intval', $this->applicable_ids ?? []);
        return in_array((int) $id, $ids, true);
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

    public function recordUsage(int $userId, ?int $paymentId = null): void
    {
        $this->increment('used_count');
        CouponUsage::create([
            'coupon_id' => $this->id,
            'user_id' => $userId,
            'payment_id' => $paymentId,
        ]);
    }

    public function getUserUsageCount(int $userId): int
    {
        return $this->usages()->where('user_id', $userId)->count();
    }

    public function canUserUse(int $userId): bool
    {
        $limit = $this->usage_limit_per_user;
        if (!$limit) return true;

        $pendingUses = Payment::where('user_id', $userId)
            ->where('status', 'pending')
            ->whereJsonContains('metadata->coupon_code', $this->code)
            ->count();

        return ($this->getUserUsageCount($userId) + $pendingUses) < $limit;
    }
}