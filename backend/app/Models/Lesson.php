<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Lesson extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'module_id',
        'title',
        'description',
        'type',
        'video_url',
        'video_provider',
        'video_duration_seconds',
        'content',
        'resources',
        'transcript',
        'sort_order',
        'is_free_preview',
        'is_published',
        'is_required',
        'estimated_minutes',
    ];

    /**
     * Rich text is cleaned every time it is read, so even content saved before the sanitizer existed
     * (or written straight into the database) cannot carry script to a student's browser.
     */
    protected function content(): \Illuminate\Database\Eloquent\Casts\Attribute
    {
        return \Illuminate\Database\Eloquent\Casts\Attribute::get(
            fn ($value) => $value === null ? null : \App\Services\HtmlSanitizer::clean($value)
        );
    }

    protected function casts(): array
    {
        return [
            'resources' => 'array',
            'transcript' => 'array',
            'is_free_preview' => 'boolean',
            'is_published' => 'boolean',
            'is_required' => 'boolean',
        ];
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class, 'course_id', 'id')->where('modules.course_id', 'courses.id');
    }

    public function progress(): HasMany
    {
        return $this->hasMany(LessonProgress::class);
    }

    public function assessments(): HasMany
    {
        return $this->hasMany(Assessment::class);
    }

    public function getCourseAttribute(): ?Course
    {
        return $this->module?->course;
    }

    public function isVideo(): bool
    {
        return $this->type === 'video';
    }

    public function isFreePreview(): bool
    {
        return $this->is_free_preview;
    }

    public function getFormattedDurationAttribute(): string
    {
        $minutes = floor($this->video_duration_seconds / 60);
        $seconds = $this->video_duration_seconds % 60;
        return sprintf('%d:%02d', $minutes, $seconds);
    }
}