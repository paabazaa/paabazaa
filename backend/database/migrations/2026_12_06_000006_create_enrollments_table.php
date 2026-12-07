<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enrollments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('course_id');
            $table->enum('status', ['active', 'completed', 'dropped', 'refunded', 'expired'])->default('active');
            $table->enum('enrollment_type', ['purchased', 'subscription', 'free', 'gifted', 'admin'])->default('free');
            $table->decimal('price_paid', 10, 2)->default(0);
            $table->string('currency', 3)->default('USD');
            $table->timestamp('enrolled_at')->useCurrent();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('expires_at')->nullable(); // For subscription access
            $table->json('progress')->nullable(); // {lesson_id: {completed, progress_percent, last_position}}
            $table->decimal('overall_progress', 5, 2)->default(0); // Percentage
            $table->integer('last_lesson_id')->nullable();
            $table->timestamp('last_accessed_at')->nullable();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $table->unique(['user_id', 'course_id']);
            $table->index(['user_id', 'status']);
            $table->index(['course_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enrollments');
    }
};