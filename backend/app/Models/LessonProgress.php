<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LessonProgress extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'enrollment_id',
        'lesson_id',
        'is_completed',
        'progress_percent',
        'last_position_seconds',
        'watch_time_seconds',
        'started_at',
        'completed_at',
        'video_heatmap',
    ];

    protected function casts(): array
    {
        return [
            'is_completed' => 'boolean',
            'progress_percent' => 'decimal:2',
            'video_heatmap' => 'array',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }
}