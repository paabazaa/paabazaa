<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Course extends Model
{
    use HasFactory, SoftDeletes;

    /** Let URLs use either the slug (public pages) or the numeric id (admin and instructor pages). */
    public function resolveRouteBinding($value, $field = null)
    {
        $field ??= is_numeric($value) ? 'id' : 'slug';

        return $this->where($field, $value)->first();
    }

    protected $fillable = [
        'organization_id',
        'language_code',
        'subtitle_languages',
        'allow_audit',
        'title',
        'slug',
        'short_description',
        'description',
        'thumbnail',
        'preview_video_url',
        'instructor_id',
        'category_id',
        'level',
        'status',
        'price_type',
        'price',
        'sale_price',
        'sale_ends_at',
        'duration_minutes',
        'lessons_count',
        'learning_objectives',
        'prerequisites',
        'skills_gained',
        'target_audience',
        'has_certificate',
        'certificate_template',
        'passing_score',
        'conditional_pass_policy',
        'allow_reviews',
        'is_featured',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'subtitle_languages' => 'array',
            'allow_audit' => 'boolean',
            'price' => 'decimal:2',
            'sale_price' => 'decimal:2',
            'sale_ends_at' => 'datetime',
            'learning_objectives' => 'array',
            'prerequisites' => 'array',
            'skills_gained' => 'array',
            'target_audience' => 'array',
            'has_certificate' => 'boolean',
            'allow_reviews' => 'boolean',
            'is_featured' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    public function instructor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'instructor_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function modules(): HasMany
    {
        return $this->hasMany(Module::class)->where('is_published', true)->orderBy('sort_order');
    }

    public function allModules(): HasMany
    {
        return $this->hasMany(Module::class)->orderBy('sort_order');
    }

    public function lessons(): HasMany
    {
        return $this->hasManyThrough(Lesson::class, Module::class);
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    public function assessments(): HasMany
    {
        return $this->hasMany(Assessment::class);
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class)->where('is_approved', true);
    }

    public function learningPaths(): BelongsToMany
    {
        return $this->belongsToMany(LearningPath::class, 'learning_path_courses')
            ->withPivot('sort_order', 'is_required', 'prerequisites')
            ->withTimestamps()
            ->orderBy('learning_path_courses.sort_order');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published');
    }

    public function scopeFeatured($query)
    {
        return $query->where('is_featured', true)->where('status', 'published');
    }

    public function scopeFree($query)
    {
        return $query->where('price_type', 'free');
    }

    public function scopePaid($query)
    {
        return $query->where('price_type', 'paid');
    }

    public function getEffectivePriceAttribute(): float
    {
        if ($this->sale_price && $this->sale_ends_at && $this->sale_ends_at->isFuture()) {
            return (float) $this->sale_price;
        }
        return (float) $this->price;
    }

    public function isOnSale(): bool
    {
        return $this->sale_price
            && $this->sale_ends_at
            && $this->sale_ends_at->isFuture()
            && $this->sale_price < $this->price;
    }

    public function getAverageRatingAttribute(): float
    {
        return $this->reviews()->avg('rating') ?? 0;
    }

    public function getReviewsCountAttribute(): int
    {
        return $this->reviews()->count();
    }

    public function organization(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function sessions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(CourseSession::class);
    }

    /** All instructors, with their role (lead, co_instructor, teaching_assistant). */
    public function instructors(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(User::class, 'course_instructors')->withPivot('role', 'sort_order')->withTimestamps();
    }

    public function skills(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Skill::class, 'course_skills')->withPivot('sort_order')->withTimestamps();
    }

    /**
     * Payments are switched off (config/platform.php): every course is saved as free and open, and
     * no price fields are ever sent to the browser.
     */
    protected static function booted(): void
    {
        static::saving(function (Course $course) {
            if (! config('platform.payments_enabled')) {
                $course->price_type = 'free';
                $course->price = 0;
                $course->sale_price = null;
                $course->sale_ends_at = null;
            }
        });
    }

    public function attributesToArray()
    {
        $attributes = parent::attributesToArray();
        if (! config('platform.payments_enabled')) {
            unset($attributes['price'], $attributes['sale_price'], $attributes['sale_ends_at'], $attributes['effective_price']);
            $attributes['price_type'] = 'free';
        }

        return $attributes;
    }
}
