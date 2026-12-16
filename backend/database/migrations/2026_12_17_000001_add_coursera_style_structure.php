<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * Structure modelled on what Coursera offers (its real database is not public; this follows its
 * public product):
 *
 *   organizations            partner universities and companies that publish courses
 *   course_instructors       several instructors per course (lead, co-instructor, teaching assistant)
 *   skills, course_skills    a shared skills list instead of free text inside each course
 *   course_sessions          scheduled runs of a course, with start and enrolment deadline
 *   enrollments              audit (free, no certificate) vs verified (paid) learning, session, final grade
 *   assessments              practice vs graded, grade weight, due date, peer-graded and programming types
 *   peer_reviews             learners grading each other's assignments
 *   course_saves             "save for later" / wishlist
 *   lesson_notes             a learner's notes, tied to a moment in a video
 *   financial_aid_applications
 *   teams, team_members, team_courses     Coursera for Business: a company assigns courses to staff
 *   learning_paths.kind      specialization, professional certificate, degree, guided project
 *   lessons.type             adds discussion prompts and labs
 */
return new class extends Migration
{
    /** Tables with soft deletes (the rest are join tables, where removing the row is the point). */
    private array $softDeletes = ['organizations', 'course_sessions', 'peer_reviews', 'lesson_notes', 'financial_aid_applications', 'teams', 'team_members'];

    public function up(): void
    {
        Schema::create('organizations', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->enum('type', ['university', 'company', 'nonprofit', 'other'])->default('university');
            $t->text('description')->nullable();
            $t->string('logo')->nullable();
            $t->string('website')->nullable();
            $t->string('country_code', 2)->nullable();
            $t->boolean('is_verified')->default(false);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->softDeletes();
            $t->index(['is_active', 'type']);
        });

        Schema::table('courses', function (Blueprint $t) {
            $t->unsignedBigInteger('organization_id')->nullable();
            $t->string('language_code', 10)->default('en');
            $t->json('subtitle_languages')->nullable();
            $t->boolean('allow_audit')->default(true);
            // Kept up to date by database triggers; fast to sort and filter on.
            $t->decimal('cached_rating_avg', 3, 2)->default(0);
            $t->integer('cached_rating_count')->default(0);
            $t->integer('cached_enrollment_count')->default(0);
            $t->foreign('organization_id')->references('id')->on('organizations')->onDelete('set null');
        });

        Schema::create('course_instructors', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('course_id');
            $t->unsignedBigInteger('user_id');
            $t->enum('role', ['lead', 'co_instructor', 'teaching_assistant'])->default('co_instructor');
            $t->integer('sort_order')->default(0);
            $t->timestamps();
            $t->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $t->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $t->unique(['course_id', 'user_id']);
            $t->index(['user_id', 'role']);
        });

        Schema::create('skills', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->timestamps();
        });

        Schema::create('course_skills', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('course_id');
            $t->unsignedBigInteger('skill_id');
            $t->integer('sort_order')->default(0);
            $t->timestamps();
            $t->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $t->foreign('skill_id')->references('id')->on('skills')->onDelete('cascade');
            $t->unique(['course_id', 'skill_id']);
            $t->index(['skill_id']);
        });

        Schema::create('course_sessions', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('course_id');
            $t->string('name')->nullable();
            $t->timestamp('starts_at');
            $t->timestamp('ends_at')->nullable();
            $t->timestamp('enrollment_deadline')->nullable();
            $t->integer('max_learners')->nullable();
            $t->boolean('is_open')->default(true);
            $t->timestamps();
            $t->softDeletes();
            $t->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $t->index(['course_id', 'starts_at']);
        });

        Schema::table('enrollments', function (Blueprint $t) {
            $t->enum('enrollment_mode', ['audit', 'verified'])->default('verified');
            $t->unsignedBigInteger('course_session_id')->nullable();
            $t->decimal('final_grade', 5, 2)->nullable();
            $t->foreign('course_session_id')->references('id')->on('course_sessions')->onDelete('set null');
        });

        Schema::table('assessments', function (Blueprint $t) {
            $t->boolean('is_graded')->default(true);
            $t->decimal('weight', 5, 2)->default(0);
            $t->timestamp('due_at')->nullable();
        });

        Schema::create('peer_reviews', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('assessment_attempt_id');
            $t->unsignedBigInteger('reviewer_id');
            $t->integer('score')->nullable();
            $t->text('feedback')->nullable();
            $t->enum('status', ['assigned', 'submitted', 'skipped'])->default('assigned');
            $t->timestamp('submitted_at')->nullable();
            $t->timestamps();
            $t->softDeletes();
            $t->foreign('assessment_attempt_id')->references('id')->on('assessment_attempts')->onDelete('cascade');
            $t->foreign('reviewer_id')->references('id')->on('users')->onDelete('cascade');
            $t->unique(['assessment_attempt_id', 'reviewer_id']);
            $t->index(['reviewer_id', 'status']);
        });

        Schema::table('learning_paths', function (Blueprint $t) {
            $t->enum('kind', ['specialization', 'professional_certificate', 'degree', 'guided_project'])->default('specialization');
            $t->unsignedBigInteger('organization_id')->nullable();
            $t->foreign('organization_id')->references('id')->on('organizations')->onDelete('set null');
        });

        Schema::create('course_saves', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('user_id');
            $t->unsignedBigInteger('course_id');
            $t->timestamps();
            $t->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $t->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $t->unique(['user_id', 'course_id']);
            $t->index(['course_id']);
        });

        Schema::create('lesson_notes', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('user_id');
            $t->unsignedBigInteger('lesson_id');
            $t->text('body');
            $t->integer('video_position_seconds')->nullable();
            $t->timestamps();
            $t->softDeletes();
            $t->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $t->foreign('lesson_id')->references('id')->on('lessons')->onDelete('cascade');
            $t->index(['user_id', 'lesson_id']);
        });

        Schema::create('financial_aid_applications', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('user_id');
            $t->unsignedBigInteger('course_id');
            $t->text('reason');
            $t->text('goals');
            $t->enum('status', ['pending', 'approved', 'denied', 'withdrawn'])->default('pending');
            $t->integer('discount_percent')->nullable();
            $t->unsignedBigInteger('decided_by')->nullable();
            $t->timestamp('decided_at')->nullable();
            $t->text('decision_note')->nullable();
            $t->timestamps();
            $t->softDeletes();
            $t->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $t->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $t->foreign('decided_by')->references('id')->on('users')->onDelete('set null');
            $t->unique(['user_id', 'course_id']);
            $t->index(['status', 'created_at']);
        });

        Schema::create('teams', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->unsignedBigInteger('owner_id');
            $t->unsignedBigInteger('organization_id')->nullable();
            $t->integer('seat_limit')->nullable();
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->softDeletes();
            $t->foreign('owner_id')->references('id')->on('users')->onDelete('restrict');
            $t->foreign('organization_id')->references('id')->on('organizations')->onDelete('set null');
        });

        Schema::create('team_members', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('team_id');
            $t->unsignedBigInteger('user_id');
            $t->enum('role', ['owner', 'admin', 'member'])->default('member');
            $t->enum('status', ['invited', 'active', 'removed'])->default('active');
            $t->timestamp('joined_at')->nullable();
            $t->timestamps();
            $t->softDeletes();
            $t->foreign('team_id')->references('id')->on('teams')->onDelete('cascade');
            $t->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $t->unique(['team_id', 'user_id']);
            $t->index(['user_id', 'status']);
        });

        Schema::create('team_courses', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('team_id');
            $t->unsignedBigInteger('course_id');
            $t->unsignedBigInteger('assigned_by')->nullable();
            $t->timestamp('due_at')->nullable();
            $t->timestamps();
            $t->foreign('team_id')->references('id')->on('teams')->onDelete('cascade');
            $t->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $t->foreign('assigned_by')->references('id')->on('users')->onDelete('set null');
            $t->unique(['team_id', 'course_id']);
            $t->index(['course_id']);
        });

        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        // Soft-deleted rows must not block their replacements (same rule as the earlier hardening).
        foreach ([
            'peer_reviews' => ['assessment_attempt_id', 'reviewer_id'],
            'financial_aid_applications' => ['user_id', 'course_id'],
            'team_members' => ['team_id', 'user_id'],
        ] as $table => $cols) {
            $name = $table . '_' . implode('_', $cols);
            DB::unprepared(sprintf(
                'alter table %1$s drop constraint if exists %2$s_unique;'
                . 'create unique index %2$s_active_unique on %1$s (%3$s) where deleted_at is null',
                $table, $name, implode(', ', $cols)
            ));
        }

        // Wider type lists: Coursera's discussion prompts, labs, peer-graded and programming assignments.
        DB::unprepared(<<<'SQL'
            alter table lessons drop constraint lessons_type_check;
            alter table lessons add constraint lessons_type_check
              check (type in ('video','text','quiz','assignment','live','discussion','lab'));
            alter table assessments drop constraint assessments_type_check;
            alter table assessments add constraint assessments_type_check
              check (type in ('quiz','exam','assignment','project','peer_assignment','programming'));
            SQL);

        foreach ([
            'assessments_weight_range' => ['assessments', 'weight between 0 and 100'],
            'enrollments_final_grade_range' => ['enrollments', 'final_grade is null or final_grade between 0 and 100'],
            'course_sessions_dates' => ['course_sessions', 'ends_at is null or ends_at > starts_at'],
            'course_sessions_max_learners' => ['course_sessions', 'max_learners is null or max_learners > 0'],
            'peer_reviews_score_nonneg' => ['peer_reviews', 'score is null or score >= 0'],
            'lesson_notes_position_nonneg' => ['lesson_notes', 'video_position_seconds is null or video_position_seconds >= 0'],
            'financial_aid_discount_range' => ['financial_aid_applications', 'discount_percent is null or discount_percent between 0 and 100'],
            'teams_seat_limit_positive' => ['teams', 'seat_limit is null or seat_limit > 0'],
            'courses_cached_nonneg' => ['courses', 'cached_rating_count >= 0 and cached_enrollment_count >= 0'],
        ] as $name => [$table, $expr]) {
            DB::unprepared("alter table {$table} add constraint {$name} check ({$expr})");
        }

        // Skill names are unique whatever the capitalisation ("Python" and "python" are one skill).
        DB::unprepared('create unique index skills_name_lower_unique on skills (lower(name))');
        DB::unprepared('create unique index organizations_name_lower_unique on organizations (lower(name)) where deleted_at is null');

        // Existing courses keep their instructor: make each one the lead instructor of its own course.
        DB::unprepared(
            "insert into course_instructors (course_id, user_id, role, sort_order, created_at, updated_at)
             select id, instructor_id, 'lead', 0, now(), now() from courses
             on conflict (course_id, user_id) do nothing"
        );
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                alter table lessons drop constraint if exists lessons_type_check;
                alter table lessons add constraint lessons_type_check check (type in ('video','text','quiz','assignment','live'));
                alter table assessments drop constraint if exists assessments_type_check;
                alter table assessments add constraint assessments_type_check check (type in ('quiz','exam','assignment','project'));
                alter table courses drop constraint if exists courses_cached_nonneg;
                alter table assessments drop constraint if exists assessments_weight_range;
                alter table enrollments drop constraint if exists enrollments_final_grade_range;
                SQL);
        }

        Schema::dropIfExists('team_courses');
        Schema::dropIfExists('team_members');
        Schema::dropIfExists('teams');
        Schema::dropIfExists('financial_aid_applications');
        Schema::dropIfExists('lesson_notes');
        Schema::dropIfExists('course_saves');
        Schema::table('learning_paths', function (Blueprint $t) {
            $t->dropForeign(['organization_id']);
            $t->dropColumn(['kind', 'organization_id']);
        });
        Schema::dropIfExists('peer_reviews');
        Schema::table('assessments', fn (Blueprint $t) => $t->dropColumn(['is_graded', 'weight', 'due_at']));
        Schema::table('enrollments', function (Blueprint $t) {
            $t->dropForeign(['course_session_id']);
            $t->dropColumn(['enrollment_mode', 'course_session_id', 'final_grade']);
        });
        Schema::dropIfExists('course_sessions');
        Schema::dropIfExists('course_skills');
        Schema::dropIfExists('skills');
        Schema::dropIfExists('course_instructors');
        Schema::table('courses', function (Blueprint $t) {
            $t->dropForeign(['organization_id']);
            $t->dropColumn(['organization_id', 'language_code', 'subtitle_languages', 'allow_audit',
                'cached_rating_avg', 'cached_rating_count', 'cached_enrollment_count']);
        });
        Schema::dropIfExists('organizations');
    }
};
