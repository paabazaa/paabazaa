<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subscription extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'interval',
        'price',
        'currency',
        'features',
        'trial_days',
        'is_active',
        'stripe_price_id',
        'paystack_plan_code',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'features' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function userSubscriptions(): HasMany
    {
        return $this->hasMany(UserSubscription::class);
    }

    public function getMonthlyPriceAttribute(): float
    {
        if ($this->interval === 'year') {
            return round($this->price / 12, 2);
        }
        return (float) $this->price;
    }
}