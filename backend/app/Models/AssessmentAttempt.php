<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssessmentAttempt extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'assessment_id',
        'user_id',
        'enrollment_id',
        'attempt_number',
        'status',
        'answers',
        'score',
        'max_score',
        'percentage',
        'started_at',
        'submitted_at',
        'graded_at',
        'graded_by',
        'feedback',
    ];

    protected function casts(): array
    {
        return [
            'answers' => 'array',
            'feedback' => 'array',
            'percentage' => 'decimal:2',
            'started_at' => 'datetime',
            'submitted_at' => 'datetime',
            'graded_at' => 'datetime',
        ];
    }

    public function assessment(): BelongsTo
    {
        return $this->belongsTo(Assessment::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class);
    }

    public function grader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'graded_by');
    }

    public function peerReviews(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(PeerReview::class, 'assessment_attempt_id');
    }

    /**
     * A peer-graded assignment is graded by the average of its classmates' scores, once enough of them
     * have reviewed it. Does nothing if an instructor already graded it. Returns true when the grade is set.
     */
    public function applyPeerReviews(): bool
    {
        if ($this->status !== 'submitted') {
            return false;
        }

        $scores = $this->peerReviews()->where('status', 'submitted')->pluck('score');
        if ($scores->count() < (int) config('platform.peer_reviews_required', 3)) {
            return false;
        }

        $this->max_score = 100;
        $this->score = (int) round($scores->avg());
        $this->percentage = round($scores->avg(), 2);
        $this->status = $this->percentage >= $this->assessment->passing_score ? 'passed' : 'failed';
        $this->graded_at = now();
        $this->save();

        return true;
    }

    public function autoGrade(): void
    {
        $questions = $this->assessment->questions;
        $totalScore = 0;
        $maxScore = 0;
        $feedback = [];

        foreach ($questions as $question) {
            $maxScore += $question->points;
            $answer = $this->answers[$question->id] ?? null;
            if ($answer !== null && $question->isAutoGradable()) {
                $result = $question->grade($answer);
                $totalScore += $result['score'];
                $feedback[$question->id] = $result;
            } else {
                $feedback[$question->id] = [
                    'score' => null,
                    'is_correct' => null,
                    'feedback' => 'Pending manual grading',
                ];
            }
        }

        $this->score = $totalScore;
        $this->max_score = $maxScore;
        $this->percentage = $maxScore > 0 ? round(($totalScore / $maxScore) * 100, 2) : 0;
        $this->feedback = $feedback;

        // Determine pass/fail for auto-graded portions
        $autoGradedQuestions = $questions->filter(fn ($question) => $question->isAutoGradable());
        // Peer-graded work always waits for the classmates' reviews, even if it has no questions.
        if ($this->assessment->type !== 'peer_assignment' && $autoGradedQuestions->count() === $questions->count()) {
            // Fully auto-graded
            $this->status = $this->percentage >= $this->assessment->passing_score ? 'passed' : 'failed';
            $this->graded_at = now();
        } else {
            // Mixed grading - needs manual review
            $this->status = 'submitted';
        }

        $this->save();
    }

    public function manualGrade(int $score, User $grader, array $feedback = []): void
    {
        $this->score = $score;
        $this->percentage = $this->max_score > 0 ? round(($score / $this->max_score) * 100, 2) : 0;
        $this->status = $this->percentage >= $this->assessment->passing_score ? 'passed' : 'failed';
        $this->graded_by = $grader->id;
        $this->graded_at = now();
        $this->feedback = array_merge($this->feedback ?? [], $feedback);
        $this->save();
    }

    public function submit(): void
    {
        $this->status = 'submitted';
        $this->submitted_at = now();

        if ($this->assessment->grading_type === 'auto') {
            $this->autoGrade();
        }

        $this->save();
    }
}