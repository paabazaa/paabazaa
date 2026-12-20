<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * One academic standard for every course, with room for each course to differ a little.
 *
 *   90-100%   Distinction
 *   pass mark (courses.passing_score, now 80% unless the course says otherwise)   Pass: certificate issued
 *   70% up to the pass mark   Conditional pass or reassessment, set per course
 *   below 70%   Not passed
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('courses', function (Blueprint $t) {
            // What happens to a learner between 70% and the pass mark.
            $t->string('conditional_pass_policy', 20)->default('reassessment');
        });

        Schema::table('certificates', function (Blueprint $t) {
            $t->decimal('final_grade', 5, 2)->nullable();
            $t->string('grade_band', 20)->nullable();
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                -- The overall pass mark for new courses is the standard 80% (existing courses keep theirs).
                alter table public.courses alter column passing_score set default 80;
                alter table public.courses add constraint courses_conditional_policy_check
                  check (conditional_pass_policy in ('reassessment', 'conditional_pass'));
                alter table public.certificates add constraint certificates_final_grade_range
                  check (final_grade is null or final_grade between 0 and 100);
                alter table public.certificates add constraint certificates_grade_band_check
                  check (grade_band is null or grade_band in ('distinction', 'pass', 'conditional_pass'));
                -- New assessments start at the standard 80% pass mark (existing ones keep theirs).
                alter table public.assessments alter column passing_score set default 80;
                SQL);
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                alter table public.assessments alter column passing_score set default 70;
                alter table public.certificates drop constraint if exists certificates_grade_band_check;
                alter table public.certificates drop constraint if exists certificates_final_grade_range;
                alter table public.courses drop constraint if exists courses_conditional_policy_check;
                alter table public.courses alter column passing_score set default 70;
                SQL);
        }
        Schema::table('certificates', fn (Blueprint $t) => $t->dropColumn(['final_grade', 'grade_band']));
        Schema::table('courses', fn (Blueprint $t) => $t->dropColumn(['conditional_pass_policy']));
    }
};
