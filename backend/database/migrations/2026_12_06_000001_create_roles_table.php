<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique(); // student, instructor, admin
            $table->string('display_name');
            $table->text('description')->nullable();
            $table->json('permissions')->nullable(); // JSON array of permission strings
            $table->timestamps();
        });

        // Insert default roles
        \DB::table('roles')->insert([
            ['name' => 'student', 'display_name' => 'Student', 'description' => 'Regular platform learner', 'permissions' => json_encode(['view_courses', 'enroll_courses', 'take_assessments', 'view_certificates', 'participate_forums']), 'created_at' => now(), 'updated_at' => now()],
            ['name' => 'instructor', 'display_name' => 'Instructor', 'description' => 'Course creator and teacher', 'permissions' => json_encode(['view_courses', 'enroll_courses', 'take_assessments', 'view_certificates', 'participate_forums', 'create_courses', 'manage_own_courses', 'grade_submissions', 'view_analytics']), 'created_at' => now(), 'updated_at' => now()],
            ['name' => 'admin', 'display_name' => 'Administrator', 'description' => 'Platform administrator', 'permissions' => json_encode(['*']), 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('roles');
    }
};