<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class ForumPost extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'forum_id',
        'user_id',
        'parent_id',
        'title',
        'content',
        'type',
        'is_pinned',
        'is_locked',
        'is_approved',
        'is_solution',
        'likes_count',
        'replies_count',
        'last_activity_at',
    ];

    protected function casts(): array
    {
        return [
            'is_pinned' => 'boolean',
            'is_locked' => 'boolean',
            'is_approved' => 'boolean',
            'is_solution' => 'boolean',
            'last_activity_at' => 'datetime',
        ];
    }

    public function forum(): BelongsTo
    {
        return $this->belongsTo(Forum::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(ForumPost::class, 'parent_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(ForumPost::class, 'parent_id')->where('is_approved', true)->orderBy('created_at');
    }

    public function allReplies(): HasMany
    {
        return $this->hasMany(ForumPost::class, 'parent_id');
    }

    public function isTopLevel(): bool
    {
        return is_null($this->parent_id);
    }

    public function isReply(): bool
    {
        return !is_null($this->parent_id);
    }
}