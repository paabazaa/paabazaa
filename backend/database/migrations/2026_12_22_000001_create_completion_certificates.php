<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The first of a learner's two certificates: the Certificate of Completion, which records the raw score
 * and the grade. It is issued once all the course work is finished (whether or not the learner passed)
 * and always shows their best scores. The second is the existing certificate, issued only when every
 * requirement is satisfied.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('completion_certificates', function (Blueprint $t) {
            $t->id();
            $t->string('certificate_number', 30)->unique();
            $t->unsignedBigInteger('user_id');
            $t->unsignedBigInteger('course_id');
            $t->unsignedBigInteger('enrollment_id');
            $t->string('student_name');
            $t->string('course_title');
            $t->decimal('raw_score', 8, 2)->nullable();      // points earned
            $t->decimal('max_score', 8, 2)->nullable();      // points available
            $t->decimal('final_grade', 5, 2)->nullable();    // overall percentage (weighted)
            $t->string('grade_band', 20)->nullable();        // distinction, pass, conditional, not_passed
            $t->json('breakdown')->nullable();               // one row per graded assessment
            $t->timestamp('issued_at');
            $t->timestamps();
            $t->softDeletes();
            $t->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $t->foreign('course_id')->references('id')->on('courses')->onDelete('cascade');
            $t->foreign('enrollment_id')->references('id')->on('enrollments')->onDelete('cascade');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                create unique index completion_certificates_user_course_uq
                  on public.completion_certificates (user_id, course_id) where deleted_at is null;
                create index completion_certificates_course_idx on public.completion_certificates (course_id);
                create index completion_certificates_enrollment_idx on public.completion_certificates (enrollment_id);
                alter table public.completion_certificates add constraint completion_certificates_scores_check
                  check ((raw_score is null or raw_score >= 0) and (max_score is null or max_score >= 0)
                         and (raw_score is null or max_score is null or raw_score <= max_score)
                         and (final_grade is null or final_grade between 0 and 100));
                alter table public.completion_certificates add constraint completion_certificates_band_check
                  check (grade_band is null or grade_band in ('distinction', 'pass', 'conditional', 'not_passed'));

                alter table public.completion_certificates alter column created_at set default now(), alter column created_at set not null;
                alter table public.completion_certificates alter column updated_at set default now(), alter column updated_at set not null;
                create trigger trg_touch_updated_at before update on public.completion_certificates
                  for each row execute function public.touch_updated_at();
                create trigger trg_audit after insert or update or delete on public.completion_certificates
                  for each row execute function public.audit_row_change();
                alter table public.completion_certificates enable row level security;
                do $do$
                begin
                  if exists (select 1 from pg_roles where rolname = 'anon') then
                    revoke all on public.completion_certificates from anon;
                    revoke all on sequence public.completion_certificates_id_seq from anon;
                  end if;
                  if exists (select 1 from pg_roles where rolname = 'authenticated') then
                    revoke all on public.completion_certificates from authenticated;
                    revoke all on sequence public.completion_certificates_id_seq from authenticated;
                  end if;
                end
                $do$;
                SQL);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('completion_certificates');
    }
};
