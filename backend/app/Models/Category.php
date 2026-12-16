<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Category extends Model
{
    use HasFactory, SoftDeletes;

    /** Let URLs use either the slug (public pages) or the numeric id (admin and instructor pages). */
    public function resolveRouteBinding($value, $field = null)
    {
        $field ??= is_numeric($value) ? 'id' : 'slug';

        return $this->where($field, $value)->first();
    }

    protected $fillable = [
        'name',
        'slug',
        'description',
        'icon',
        'color',
        'parent_id',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Category::class, 'parent_id')->where('is_active', true)->orderBy('sort_order');
    }

    public function courses(): HasMany
    {
        return $this->hasMany(Course::class)->where('status', 'published');
    }

    public function allCourses(): HasMany
    {
        return $this->hasMany(Course::class);
    }
}