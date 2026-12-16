<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Assessment extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'is_graded',
        'weight',
        'due_at',
        'course_id',
        'lesson_id',
        'title',
        'description',
        'type',
        'grading_type',
        'time_limit_minutes',
        'max_attempts',
        'passing_score',
        'questions_count',
        'total_points',
        'shuffle_questions',
        'shuffle_answers',
        'show_correct_answers',
        'show_explanations',
        'available_from',
        'available_until',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'is_graded' => 'boolean',
            'weight' => 'decimal:2',
            'due_at' => 'datetime',
            'time_limit_minutes' => 'integer',
            'max_attempts' => 'integer',
            'passing_score' => 'integer',
            'questions_count' => 'integer',
            'total_points' => 'integer',
            'shuffle_questions' => 'boolean',
            'shuffle_answers' => 'boolean',
            'show_correct_answers' => 'boolean',
            'show_explanations' => 'boolean',
            'available_from' => 'datetime',
            'available_until' => 'datetime',
            'is_published' => 'boolean',
        ];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class)->orderBy('sort_order');
    }

    public function attempts(): HasMany
    {
        return $this->hasMany(AssessmentAttempt::class);
    }

    public function userAttempts(User $user): HasMany
    {
        return $this->attempts()->where('user_id', $user->id);
    }

    public function getAttemptsCountAttribute(): int
    {
        return $this->attempts()->count();
    }

    public function isAvailable(): bool
    {
        $now = now();
        if ($this->available_from && $now->lt($this->available_from)) {
            return false;
        }
        if ($this->available_until && $now->gt($this->available_until)) {
            return false;
        }
        return $this->is_published;
    }

    public function getRemainingAttempts(User $user): int
    {
        if ($this->max_attempts === 0) {
            return PHP_INT_MAX;
        }
        $used = $this->userAttempts($user)->count();
        return max(0, $this->max_attempts - $used);
    }

    public function canAttempt(User $user): bool
    {
        return $this->isAvailable() && $this->getRemainingAttempts($user) > 0;
    }
}
