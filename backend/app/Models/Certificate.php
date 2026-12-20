<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Certificate extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'certificate_number',
        'user_id',
        'course_id',
        'enrollment_id',
        'student_name',
        'student_number',
        'course_title',
        'instructor_name',
        'issued_at',
        'valid_until',
        'verification_url',
        'qr_code_path',
        'pdf_path',
        'metadata',
        'status',
        'revocation_reason',
    ];

    protected function casts(): array
    {
        return [
            'issued_at' => 'date',
            'valid_until' => 'date',
            'metadata' => 'array',
        ];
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

    public static function generateNumber(): string
    {
        do {
            $number = 'CERT-' . strtoupper(Str::random(12));
        } while (self::where('certificate_number', $number)->exists());

        return $number;
    }

    public function getVerificationUrlAttribute(): string
    {
        return config('app.url') . '/verify/' . $this->certificate_number;
    }

    public function isValid(): bool
    {
        if ($this->status !== 'active') {
            return false;
        }
        if ($this->valid_until && $this->valid_until->isPast()) {
            return false;
        }
        return true;
    }

    public function revoke(string $reason): void
    {
        $this->status = 'revoked';
        $this->revocation_reason = $reason;
        $this->save();
    }

    public function generatePdf(): string
    {
        // This would use a PDF library like DomPDF or Browsershot
        // For now, return the path where it would be stored
        $path = 'certificates/' . $this->certificate_number . '.pdf';
        $this->pdf_path = $path;
        $this->save();
        return $path;
    }

    public function generateQrCode(): string
    {
        // Generate QR code linking to verification URL
        $path = 'certificates/qr/' . $this->certificate_number . '.png';
        $this->qr_code_path = $path;
        $this->save();
        return $path;
    }

    public function toVerificationArray(): array
    {
        return [
            'certificate_number' => $this->certificate_number,
            'student_name' => $this->student_name,
            'student_number' => $this->student_number,
            'course_title' => $this->course_title,
            'instructor_name' => $this->instructor_name,
            'issued_at' => $this->issued_at->format('F j, Y'),
            'valid_until' => $this->valid_until?->format('F j, Y'),
            'status' => $this->status,
            'verification_url' => $this->verification_url,
        ];
    }
}