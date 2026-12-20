<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserProfile extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'user_id',
        'avatar',
        'headline',
        'bio',
        'website',
        'linkedin',
        'twitter',
        'github',
        'location',
        'timezone',
        'language',
        'date_of_birth',
        'skills',
        'interests',
        'learning_goals',
        'total_learning_hours',
        'courses_completed',
        'certificates_earned',
        'current_streak_days',
        'longest_streak_days',
        'last_learning_date',
        'notification_preferences',
        'privacy_settings',
    ];

    /** The photo is always sent to the browser as a full URL (it is the picture on the ID card). */
    protected $appends = ['avatar_url'];

    public function getAvatarUrlAttribute(): ?string
    {
        return $this->avatar ? \Storage::disk('public')->url($this->avatar) : null;
    }

    protected function casts(): array
    {
        return [
            'skills' => 'array',
            'interests' => 'array',
            'learning_goals' => 'array',
            'notification_preferences' => 'array',
            'privacy_settings' => 'array',
            'date_of_birth' => 'date',
            'last_learning_date' => 'date',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function incrementLearningTime(int $minutes): void
    {
        $this->total_learning_hours += $minutes / 60;
        $this->save();
    }

    public function updateStreak(): void
    {
        $today = now()->toDateString();
        $lastDate = $this->last_learning_date?->toDateString();

        if ($lastDate === $today) {
            return; // Already updated today
        }

        if ($lastDate === now()->subDay()->toDateString()) {
            $this->current_streak_days += 1;
        } else {
            $this->current_streak_days = 1;
        }

        if ($this->current_streak_days > $this->longest_streak_days) {
            $this->longest_streak_days = $this->current_streak_days;
        }

        $this->last_learning_date = $today;
        $this->save();
    }
}