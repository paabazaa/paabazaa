<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LearningPathEnrollment extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'user_id',
        'learning_path_id',
        'status',
        'overall_progress',
        'completed_courses_count',
        'enrolled_at',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'overall_progress' => 'decimal:2',
            'enrolled_at' => 'datetime',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function learningPath(): BelongsTo
    {
        return $this->belongsTo(LearningPath::class);
    }

    public function updateProgress(): void
    {
        $totalRequiredCourses = $this->learningPath->courses()
            ->wherePivot('is_required', true)
            ->count();

        if ($totalRequiredCourses === 0) {
            $this->overall_progress = 100;
            $this->completed_courses_count = 0;
            $this->save();
            return;
        }

        $completedCourses = $this->user->enrollments()
            ->whereIn('course_id', $this->learningPath->courses()->pluck('id'))
            ->where('status', 'completed')
            ->count();

        $this->completed_courses_count = $completedCourses;
        $this->overall_progress = round(($completedCourses / $totalRequiredCourses) * 100, 2);

        if ($this->overall_progress >= 100 && $this->status === 'active') {
            $this->status = 'completed';
            $this->completed_at = now();
        }

        $this->save();
    }
}