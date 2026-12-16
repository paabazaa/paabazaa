<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class LearningPath extends Model
{
    use HasFactory, SoftDeletes;

    /** Let URLs use either the slug (public pages) or the numeric id (admin and instructor pages). */
    public function resolveRouteBinding($value, $field = null)
    {
        $field ??= is_numeric($value) ? 'id' : 'slug';

        return $this->where($field, $value)->first();
    }

    protected $fillable = [
        'kind',
        'organization_id',
        'title',
        'slug',
        'description',
        'thumbnail',
        'short_description',
        'learning_outcomes',
        'prerequisites',
        'difficulty',
        'estimated_hours',
        'courses_count',
        'has_certificate',
        'certificate_template',
        'status',
        'is_featured',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'learning_outcomes' => 'array',
            'prerequisites' => 'array',
            'has_certificate' => 'boolean',
            'is_featured' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    public function courses(): BelongsToMany
    {
        return $this->belongsToMany(Course::class, 'learning_path_courses')
            ->withPivot('sort_order', 'is_required', 'prerequisites')
            ->withTimestamps()
            ->orderBy('learning_path_courses.sort_order');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(LearningPathEnrollment::class);
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published');
    }

    public function scopeFeatured($query)
    {
        return $query->where('is_featured', true)->where('status', 'published');
    }

    public function organization(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }
}
