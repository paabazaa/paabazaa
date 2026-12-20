<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Enrollment extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'enrollment_mode',
        'course_session_id',
        'final_grade',
        'user_id',
        'course_id',
        'status',
        'enrollment_type',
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
            'final_grade' => 'decimal:2',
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
        $totalRequiredLessons = count($this->requiredLessonIds());
        if ($totalRequiredLessons === 0) {
            $this->overall_progress = 100;
            $this->save();
            return;
        }

        // Only required lessons count, so optional ones cannot stand in for them.
        $completedLessons = $this->lessonProgress()
            ->where('is_completed', true)
            ->whereIn('lesson_id', $this->requiredLessonIds())
            ->count();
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

        $this->completeIfEligible();
    }

    private function requiredLessonIds(): array
    {
        return $this->course->lessons()
            ->where('lessons.is_required', true)
            ->where('lessons.is_published', true)
            ->pluck('lessons.id')
            ->all();
    }

    /** 90% and above is a distinction (or the course's own pass mark, if that is higher). */
    public const DISTINCTION_MARK = 90;

    /** Below 70% is never a pass, whatever the course says. */
    public const FLOOR_MARK = 70;

    /**
     * The learner's overall grade: the best attempt at every graded, published assessment, weighted by
     * the assessment's weight (equal weights when none are set). Null when the course has no graded work.
     */
    public function calculateFinalGrade(): ?float
    {
        $assessments = $this->course->assessments()
            ->where('is_published', true)
            ->where('is_graded', true)
            ->get();

        if ($assessments->isEmpty()) {
            return null;
        }

        $totalWeight = $assessments->sum(fn ($a) => (float) $a->weight);
        $sum = 0.0;
        foreach ($assessments as $assessment) {
            $best = (float) $this->assessmentAttempts()
                ->where('assessment_id', $assessment->id)
                ->whereIn('status', ['passed', 'failed'])
                ->max('percentage');
            $weight = $totalWeight > 0 ? (float) $assessment->weight : 1.0;
            $sum += $best * $weight;
        }
        $divisor = $totalWeight > 0 ? $totalWeight : (float) $assessments->count();

        return round($sum / $divisor, 2);
    }

    /** distinction, pass, conditional (between 70% and the pass mark) or not_passed. Null with no grade. */
    public function gradeBand(?float $grade = null): ?string
    {
        $grade ??= $this->calculateFinalGrade();
        if ($grade === null) {
            return null;
        }

        $passMark = (int) ($this->course->passing_score ?: 80);

        if ($grade >= max(self::DISTINCTION_MARK, $passMark)) {
            return 'distinction';
        }
        if ($grade >= $passMark) {
            return 'pass';
        }
        if ($grade >= min(self::FLOOR_MARK, $passMark)) {
            return 'conditional';
        }

        return 'not_passed';
    }

    /** Whether the overall grade is good enough. Between 70% and the pass mark depends on the course's policy. */
    public function meetsGradeRequirement(): bool
    {
        $band = $this->gradeBand();

        return match ($band) {
            null, 'distinction', 'pass' => true,
            'conditional' => ($this->course->conditional_pass_policy ?? 'reassessment') === 'conditional_pass',
            default => false,
        };
    }

    /** Every required lesson is done and every published quiz, exam, assignment and project is passed. */
    public function requirementsMet(): bool
    {
        $lessonIds = $this->requiredLessonIds();
        $assessments = $this->course->assessments()->where('is_published', true)->get();

        // A course with nothing to complete (no required lessons, no assessments) never completes by itself.
        if (count($lessonIds) === 0 && $assessments->isEmpty()) {
            return false;
        }

        $lessonsDone = $this->lessonProgress()
            ->where('is_completed', true)
            ->whereIn('lesson_id', $lessonIds)
            ->count();

        if ($lessonsDone < count($lessonIds)) {
            return false;
        }

        foreach ($assessments as $assessment) {
            $passed = $this->assessmentAttempts()
                ->where('assessment_id', $assessment->id)
                ->where('status', 'passed')
                ->first();
            if (!$passed) {
                return false;
            }
        }

        // Finally the overall grade must meet the course's standard.
        return $this->meetsGradeRequirement();
    }

    /**
     * Called every time a learner finishes a lesson or an assessment is submitted or graded. When every
     * requirement is met the course is completed and the certificate is issued automatically. Also repairs
     * a completed enrollment whose certificate is missing (for example if issuing failed once).
     */
    public function completeIfEligible(): void
    {
        $this->issueCompletionCertificate();

        if (!$this->requirementsMet()) {
            return;
        }

        if ($this->status === 'active') {
            $this->completeCourse();
        } elseif ($this->status === 'completed' && $this->course->has_certificate) {
            $this->generateCertificate();
        }
    }

    public function completeCourse(): void
    {
        // Stay active until then, so the student can still take what is outstanding.
        if (!$this->requirementsMet()) {
            return;
        }

        $this->status = 'completed';
        $this->completed_at = now();
        $this->overall_progress = 100;
        $this->final_grade = $this->calculateFinalGrade();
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

        if (!$this->requirementsMet()) {
            return null;
        }

        $grade = $this->calculateFinalGrade();

        try {
            $certificate = Certificate::create([
                'certificate_number' => Certificate::generateNumber(),
                'user_id' => $this->user_id,
                'course_id' => $this->course_id,
                'enrollment_id' => $this->id,
                'student_name' => $this->user->name,
                'course_title' => $this->course->title,
                'instructor_name' => $this->course->instructor->name,
                'issued_at' => now(),
                'status' => 'active',
                'final_grade' => $grade,
                'grade_band' => match ($this->gradeBand($grade)) {
                    'distinction' => 'distinction',
                    'conditional' => 'conditional_pass',
                    null => null,
                    default => 'pass',
                },
            ]);
        } catch (\Illuminate\Database\UniqueConstraintViolationException $e) {
            // Two requests finished the course at the same moment: the other one issued it first.
            return Certificate::where('user_id', $this->user_id)->where('course_id', $this->course_id)->first();
        }

        Notification::createForUser(
            $this->user_id,
            'certificate_issued',
            $certificate,
            ['course_title' => $this->course->title, 'certificate_number' => $certificate->certificate_number]
        );

        return $certificate;
    }

    /** All required lessons are done and every graded assessment has been marked at least once. */
    public function courseWorkFinished(): bool
    {
        $lessonIds = $this->requiredLessonIds();
        $lessonsDone = $this->lessonProgress()->where('is_completed', true)->whereIn('lesson_id', $lessonIds)->count();
        if ($lessonsDone < count($lessonIds)) {
            return false;
        }

        $assessments = $this->course->assessments()->where('is_published', true)->get();
        if (count($lessonIds) === 0 && $assessments->isEmpty()) {
            return false;
        }

        foreach ($assessments as $assessment) {
            $marked = $this->assessmentAttempts()
                ->where('assessment_id', $assessment->id)
                ->whereIn('status', ['passed', 'failed'])
                ->count();
            if ($marked === 0) {
                return false;
            }
        }

        return true;
    }

    /**
     * The first certificate. Issued once all the work is finished, whether or not the learner passed, and
     * refreshed with their best scores every time this runs. Returns null until the work is finished.
     */
    public function issueCompletionCertificate(): ?CompletionCertificate
    {
        if (!$this->courseWorkFinished()) {
            return null;
        }

        $breakdown = [];
        $raw = 0.0;
        $max = 0.0;
        foreach ($this->course->assessments()->where('is_published', true)->where('is_graded', true)->get() as $assessment) {
            $best = $this->assessmentAttempts()
                ->where('assessment_id', $assessment->id)
                ->whereIn('status', ['passed', 'failed'])
                ->orderByDesc('percentage')
                ->first();
            $score = (float) ($best->score ?? 0);
            $outOf = (float) ($best->max_score ?? 0);
            $raw += $score;
            $max += $outOf;
            $breakdown[] = [
                'title' => $assessment->title,
                'type' => $assessment->type,
                'score' => $score,
                'max_score' => $outOf,
                'percentage' => (float) ($best->percentage ?? 0),
                'weight' => (float) $assessment->weight,
            ];
        }

        $grade = $this->calculateFinalGrade();
        $details = [
            'student_name' => $this->user->name,
            'course_title' => $this->course->title,
            'raw_score' => $raw,
            'max_score' => $max,
            'final_grade' => $grade,
            'grade_band' => $this->gradeBand($grade),
            'breakdown' => $breakdown,
        ];

        $existing = CompletionCertificate::where('user_id', $this->user_id)->where('course_id', $this->course_id)->first();
        if ($existing) {
            $existing->update($details);

            return $existing;
        }

        try {
            return CompletionCertificate::create($details + [
                'certificate_number' => CompletionCertificate::generateNumber(),
                'user_id' => $this->user_id,
                'course_id' => $this->course_id,
                'enrollment_id' => $this->id,
                'issued_at' => now(),
            ]);
        } catch (\Illuminate\Database\UniqueConstraintViolationException $e) {
            return CompletionCertificate::where('user_id', $this->user_id)->where('course_id', $this->course_id)->first();
        }
    }

    public function session(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(CourseSession::class, 'course_session_id');
    }

    public function attributesToArray()
    {
        $attributes = parent::attributesToArray();
        if (! config('platform.payments_enabled')) {
            unset($attributes['price_paid']);
        }

        return $attributes;
    }
}
