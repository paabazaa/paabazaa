<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

/**
 * Certificate of Completion: the learner's first certificate. Shows the raw score and the grade once
 * all the course work is finished. The second certificate (Certificate) is issued only when satisfied.
 */
class CompletionCertificate extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'certificate_number', 'user_id', 'course_id', 'enrollment_id', 'student_name', 'course_title',
        'raw_score', 'max_score', 'final_grade', 'grade_band', 'breakdown', 'issued_at',
    ];

    protected function casts(): array
    {
        return [
            'raw_score' => 'decimal:2',
            'max_score' => 'decimal:2',
            'final_grade' => 'decimal:2',
            'breakdown' => 'array',
            'issued_at' => 'datetime',
        ];
    }

    public static function generateNumber(): string
    {
        do {
            $number = 'COMP-' . strtoupper(Str::random(12));
        } while (self::withTrashed()->where('certificate_number', $number)->exists());

        return $number;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class);
    }
}
