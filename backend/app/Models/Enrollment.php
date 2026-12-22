<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Enrollment extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'course_id',
        'status',
        'enrollment_type',
        'user_subscription_id',
        'price_paid',
        'currency',
        'enrolled_at',
        'started_at',
        'completed_at',
        'expires_at',
        'progress',
        'overall_progress',
        'last_lesson_id',
        'last_accessed_at',
    ];

    protected function casts(): array
    {
        return [
            'price_paid' => 'decimal:2',
            'enrolled_at' => 'datetime',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'expires_at' => 'datetime',
            'progress' => 'array',
            'overall_progress' => 'decimal:2',
            'last_accessed_at' => 'datetime',
        ];
    }

    public function userSubscription(): BelongsTo
    {
        return $this->belongsTo(UserSubscription::class);
    }

    public function hasAccess(): bool
    {
        if (!in_array($this->status, ['active', 'completed'], true)) {
            return false;
        }

        if ($this->expires_at && $this->expires_at->isPast()) {
            return false;
        }

        if ($this->enrollment_type === 'subscription') {
            return $this->userSubscription !== null && $this->userSubscription->hasAccess();
        }

        return true;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function lessonProgress(): HasMany
    {
        return $this->hasMany(LessonProgress::class);
    }

    public function assessmentAttempts(): HasMany
    {
        return $this->hasMany(AssessmentAttempt::class);
    }

    public function certificate(): HasMany
    {
        return $this->hasMany(Certificate::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function getLastLessonAttribute(): ?Lesson
    {
        return $this->last_lesson_id ? Lesson::find($this->last_lesson_id) : null;
    }

    public function updateProgress(): void
    {
        $totalRequiredLessons = $this->course->lessons()->where('is_required', true)->count();
        if ($totalRequiredLessons === 0) {
            $this->overall_progress = 100;
            $this->save();
            return;
        }

        $completedLessons = $this->lessonProgress()->where('is_completed', true)->count();
        $this->overall_progress = round(($completedLessons / $totalRequiredLessons) * 100, 2);
        $this->save();
    }

    public function markLessonComplete(Lesson $lesson): void
    {
        $progress = $this->lessonProgress()->firstOrCreate(['lesson_id' => $lesson->id]);
        $progress->is_completed = true;
        $progress->progress_percent = 100;
        $progress->completed_at = now();
        $progress->save();

        $this->last_lesson_id = $lesson->id;
        $this->last_accessed_at = now();
        if (!$this->started_at) {
            $this->started_at = now();
        }
        $this->updateProgress();

        // Check if course is completed
        if ($this->overall_progress >= 100 && $this->status === 'active') {
            $this->completeCourse();
        }
    }

    public function completeCourse(): void
    {
        $this->status = 'completed';
        $this->completed_at = now();
        $this->overall_progress = 100;
        $this->save();

        // Generate certificate if eligible
        if ($this->course->has_certificate) {
            $this->generateCertificate();
        }
    }

    public function generateCertificate(): ?Certificate
    {
        // Check if certificate already exists
        $existing = Certificate::where('user_id', $this->user_id)
            ->where('course_id', $this->course_id)
            ->first();

        if ($existing) {
            return $existing;
        }

        // Check all requirements met
        if ($this->overall_progress < 100) {
            return null;
        }

        // Check assessments passed
        $requiredAssessments = $this->course->assessments()->where('is_published', true)->get();
        foreach ($requiredAssessments as $assessment) {
            $passedAttempt = $this->assessmentAttempts()
                ->where('assessment_id', $assessment->id)
                ->where('status', 'passed')
                ->first();
            if (!$passedAttempt) {
                return null; // Assessment not passed
            }
        }

        return Certificate::create([
            'certificate_number' => Certificate::generateNumber(),
            'user_id' => $this->user_id,
            'course_id' => $this->course_id,
            'enrollment_id' => $this->id,
            'student_name' => $this->user->name,
            'course_title' => $this->course->title,
            'instructor_name' => $this->course->instructor->name,
            'issued_at' => now(),
            'status' => 'active',
        ]);
    }
}