<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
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
        'guardian_email',
        'guardian_consent_at',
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

    /**
     * The photo is sent to the browser as a short-lived signed URL, never as a public file link.
     * It is included only for the owner, administrators and instructors (whose photo is part of their public
     * profile). Learners' photos stay hidden from other visitors, for example next to reviews.
     */
    protected $appends = ['avatar_url'];

    /** The raw storage path and the guardian details are never sent to the browser. */
    protected $hidden = ['avatar', 'guardian_email', 'guardian_consent_at'];

    private static array $instructorCache = [];

    public function getAvatarUrlAttribute(): ?string
    {
        if (!$this->avatar || !$this->exists) {
            return null;
        }
        $viewer = auth('sanctum')->user();
        $isOwner = $viewer && (int) $viewer->id === (int) $this->user_id;
        if (!$isOwner && !($viewer && $viewer->isAdmin()) && !$this->belongsToInstructor()) {
            return null;
        }

        return URL::temporarySignedRoute('profile-photo', now()->addMinutes(15), ['profile' => $this->id]);
    }

    private function belongsToInstructor(): bool
    {
        return self::$instructorCache[$this->user_id] ??= DB::table('users')
            ->join('roles', 'roles.id', '=', 'users.role_id')
            ->where('users.id', $this->user_id)->where('roles.name', 'instructor')->exists();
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