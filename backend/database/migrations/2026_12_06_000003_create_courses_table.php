<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->text('short_description');
            $table->longText('description');
            $table->string('thumbnail')->nullable();
            $table->string('preview_video_url')->nullable();
            $table->unsignedBigInteger('instructor_id');
            $table->unsignedBigInteger('category_id');
            $table->enum('level', ['beginner', 'intermediate', 'advanced'])->default('beginner');
            $table->enum('status', ['draft', 'pending_review', 'published', 'archived'])->default('draft');
            $table->enum('price_type', ['free', 'paid', 'subscription'])->default('free');
            $table->decimal('price', 10, 2)->default(0);
            $table->decimal('sale_price', 10, 2)->nullable();
            $table->timestamp('sale_ends_at')->nullable();
            $table->integer('duration_minutes')->default(0); // Total video duration
            $table->integer('lessons_count')->default(0);
            $table->json('learning_objectives')->nullable();
            $table->json('prerequisites')->nullable();
            $table->json('skills_gained')->nullable();
            $table->json('target_audience')->nullable();
            $table->boolean('has_certificate')->default(true);
            $table->string('certificate_template')->nullable();
            $table->integer('passing_score')->default(70); // Percentage
            $table->boolean('allow_reviews')->default(true);
            $table->boolean('is_featured')->default(false);
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('instructor_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('category_id')->references('id')->on('categories')->onDelete('restrict');
            $table->index(['status', 'is_featured']);
            $table->index(['category_id', 'status']);
            $table->index(['instructor_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('courses');
    }
};