<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('questions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('assessment_id');
            $table->enum('type', ['multiple_choice', 'true_false', 'short_answer', 'essay', 'file_upload', 'matching', 'ordering'])->default('multiple_choice');
            $table->longText('question_text');
            $table->json('options')->nullable(); // For multiple_choice: [{id, text, is_correct, explanation}]
            $table->json('correct_answer')->nullable(); // For auto-grading
            $table->text('explanation')->nullable();
            $table->integer('points')->default(1);
            $table->integer('sort_order')->default(0);
            $table->json('metadata')->nullable(); // For matching/ordering: {left: [], right: []}
            $table->boolean('is_required')->default(true);
            $table->timestamps();

            $table->foreign('assessment_id')->references('id')->on('assessments')->onDelete('cascade');
            $table->index(['assessment_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('questions');
    }
};