<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('certificates', function (Blueprint $table) {
            $table->id();
            $table->string('certificate_number')->unique(); // Unique verification code
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('course_id');
            $table->unsignedBigInteger('enrollment_id');
            $table->string('student_name'); // Snapshot at time of issuance
            $table->string('course_title'); // Snapshot at time of issuance
            $table->string('instructor_name')->nullable(); // Snapshot
            $table->date('issued_at')->useCurrent();
            $table->date('valid_until')->nullable(); // For expiring certifications
            $table->string('verification_url')->nullable(); // Public verification link
            $table->string('qr_code_path')->nullable(); // Path to QR code image
            $table->string('pdf_path')->nullable(); // Path to generated PDF
            $table->json('metadata')->nullable(); // Additional data: grade, hours, etc.
            $table->enum('status', ['active', 'revoked', 'expired'])->default('active');
            $table->text('revocation_reason')->nullable();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $table->foreign('enrollment_id')->references('id')->on('enrollments')->onDelete('cascade');
            $table->unique(['user_id', 'course_id']); // One certificate per user per course
            $table->index(['certificate_number']);
            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('certificates');
    }
};