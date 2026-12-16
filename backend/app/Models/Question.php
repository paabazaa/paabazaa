<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Question extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'assessment_id',
        'type',
        'question_text',
        'options',
        'correct_answer',
        'explanation',
        'points',
        'sort_order',
        'metadata',
        'is_required',
    ];

    protected function casts(): array
    {
        return [
            'options' => 'array',
            'correct_answer' => 'array',
            'metadata' => 'array',
            'is_required' => 'boolean',
        ];
    }

    public function assessment(): BelongsTo
    {
        return $this->belongsTo(Assessment::class);
    }

    public function isAutoGradable(): bool
    {
        return in_array($this->type, ['multiple_choice', 'true_false', 'matching', 'ordering']);
    }

    public function grade(array $answer): array
    {
        if (!$this->isAutoGradable()) {
            return ['score' => null, 'is_correct' => null, 'feedback' => 'Requires manual grading'];
        }

        $correct = $this->correct_answer;
        $isCorrect = false;

        switch ($this->type) {
            case 'multiple_choice':
                $isCorrect = $this->gradeMultipleChoice($answer, $correct);
                break;
            case 'true_false':
                $isCorrect = $this->gradeTrueFalse($answer, $correct);
                break;
            case 'matching':
                $isCorrect = $this->gradeMatching($answer, $correct);
                break;
            case 'ordering':
                $isCorrect = $this->gradeOrdering($answer, $correct);
                break;
        }

        $score = $isCorrect ? $this->points : 0;
        return [
            'score' => $score,
            'is_correct' => $isCorrect,
            'feedback' => $isCorrect ? 'Correct!' : ($this->explanation ?? 'Incorrect.'),
        ];
    }

    private function gradeMultipleChoice(array $answer, array $correct): bool
    {
        $selected = $answer['selected'] ?? [];
        $correctIds = collect($correct)->where('is_correct', true)->pluck('id')->toArray();
        return count($selected) === count($correctIds) && empty(array_diff($selected, $correctIds));
    }

    private function gradeTrueFalse(array $answer, array $correct): bool
    {
        return ($answer['value'] ?? null) === ($correct['value'] ?? null);
    }

    private function gradeMatching(array $answer, array $correct): bool
    {
        $pairs = $answer['pairs'] ?? [];
        $correctPairs = $correct['pairs'] ?? [];
        return $pairs === $correctPairs;
    }

    private function gradeOrdering(array $answer, array $correct): bool
    {
        $order = $answer['order'] ?? [];
        $correctOrder = $correct['order'] ?? [];
        return $order === $correctOrder;
    }
}