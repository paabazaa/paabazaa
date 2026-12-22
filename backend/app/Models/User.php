<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable implements MustVerifyEmail
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role_id',
        'is_active',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'admin_mfa_secret',
        'admin_mfa_recovery_codes',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'admin_mfa_enabled' => 'boolean',
            'admin_mfa_secret' => 'encrypted',
            'admin_mfa_recovery_codes' => 'array',
            'admin_mfa_last_used_counter' => 'integer',
        ];
    }

    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    public function profile()
    {
        return $this->hasOne(UserProfile::class);
    }

    public function taughtCourses()
    {
        return $this->hasMany(Course::class, 'instructor_id');
    }

    public function enrollments()
    {
        return $this->hasMany(Enrollment::class);
    }

    public function activeEnrollments()
    {
        return $this->hasMany(Enrollment::class)->where('status', 'active');
    }

    public function completedCourses()
    {
        return $this->hasMany(Enrollment::class)->where('status', 'completed');
    }

    public function lessonProgress()
    {
        return $this->hasManyThrough(LessonProgress::class, Enrollment::class);
    }

    public function assessmentAttempts()
    {
        return $this->hasMany(AssessmentAttempt::class);
    }

    public function certificates()
    {
        return $this->hasMany(Certificate::class);
    }

    public function learningPathEnrollments()
    {
        return $this->hasMany(LearningPathEnrollment::class);
    }

    public function forumPosts()
    {
        return $this->hasMany(ForumPost::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    public function subscriptions()
    {
        return $this->hasMany(UserSubscription::class);
    }

    public function activeSubscription()
    {
        return $this->hasOne(UserSubscription::class)
            ->whereIn('status', ['active', 'trialing'])
            ->where(function ($query) {
                $query->whereNull('current_period_end')->orWhere('current_period_end', '>', now());
            });
    }

    public function reviews()
    {
        return $this->hasMany(Review::class);
    }

    public function notifications()
    {
        return $this->hasMany(Notification::class)->unread();
    }

    public function hasRole(string $roleName): bool
    {
        return $this->role?->name === $roleName;
    }

    public function hasAnyRole(array $roleNames): bool
    {
        return in_array($this->role?->name, $roleNames);
    }

    public function hasPermission(string $permission): bool
    {
        if ($this->role?->permissions) {
            $permissions = is_string($this->role->permissions)
                ? json_decode($this->role->permissions, true)
                : $this->role->permissions;

            if (in_array('*', $permissions)) {
                return true;
            }

            return in_array($permission, $permissions);
        }
        return false;
    }

    public function isStudent(): bool
    {
        return $this->hasRole('student');
    }

    public function isInstructor(): bool
    {
        return $this->hasRole('instructor');
    }

    public function isAdmin(): bool
    {
        return $this->hasRole('admin');
    }

    public function canTeach(): bool
    {
        return $this->isInstructor() || $this->isAdmin();
    }

    public function canManagePlatform(): bool
    {
        return $this->isAdmin();
    }
}