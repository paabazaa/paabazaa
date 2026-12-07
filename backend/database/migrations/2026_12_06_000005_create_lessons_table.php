<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lessons', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('module_id');
            $table->string('title');
            $table->text('description')->nullable();
            $table->enum('type', ['video', 'text', 'quiz', 'assignment', 'live'])->default('video');
            $table->string('video_url')->nullable(); // Mux/Cloudflare Stream playback ID or URL
            $table->string('video_provider')->nullable(); // mux, cloudflare, youtube, vimeo, self
            $table->integer('video_duration_seconds')->default(0);
            $table->longText('content')->nullable(); // For text-based lessons
            $table->json('resources')->nullable(); // Downloadable files: [{name, url, type, size}]
            $table->json('transcript')->nullable(); // Video transcript segments
            $table->integer('sort_order')->default(0);
            $table->boolean('is_free_preview')->default(false);
            $table->boolean('is_published')->default(true);
            $table->boolean('is_required')->default(true); // For course completion
            $table->integer('estimated_minutes')->default(0);
            $table->timestamps();

            $table->foreign('module_id')->references('id')->on('modules')->onDelete('cascade');
            $table->index(['module_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lessons');
    }
};