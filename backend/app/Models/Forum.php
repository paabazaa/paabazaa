<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Forum extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'course_id',
        'title',
        'description',
        'type',
        'is_pinned',
        'is_locked',
        'created_by',
        'last_post_by',
        'last_post_at',
        'posts_count',
    ];

    protected function casts(): array
    {
        return [
            'is_pinned' => 'boolean',
            'is_locked' => 'boolean',
            'last_post_at' => 'datetime',
        ];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function lastPoster(): BelongsTo
    {
        return $this->belongsTo(User::class, 'last_post_by');
    }

    public function posts(): HasMany
    {
        return $this->hasMany(ForumPost::class)->whereNull('parent_id')->orderBy('last_activity_at', 'desc');
    }

    public function allPosts(): HasMany
    {
        return $this->hasMany(ForumPost::class);
    }
}