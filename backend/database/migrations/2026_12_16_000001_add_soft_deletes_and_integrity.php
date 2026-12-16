<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * Soft deletes, foreign keys that were missing, required fields, value checks,
 * and created_at / updated_at on every application table.
 *
 * Tables deliberately WITHOUT soft deletes:
 *  - roles, learning_path_courses, coupon_usages, notifications: reference, join or throwaway rows
 *  - audit_logs: append-only, never deleted
 *  - Laravel's own tables (cache, jobs, sessions, ...): managed by the framework
 */
return new class extends Migration
{
    private array $softDeletes = [
        'users', 'user_profiles', 'categories', 'modules', 'lessons', 'enrollments', 'lesson_progress',
        'assessments', 'questions', 'assessment_attempts', 'certificates', 'learning_path_enrollments',
        'forums', 'payments', 'subscriptions', 'user_subscriptions', 'reviews', 'coupons',
    ];

    /** Unique rules that must ignore soft-deleted rows, or a deleted row blocks its replacement. */
    private array $partialUniques = [
        'enrollments' => ['user_id', 'course_id'],
        'reviews' => ['enrollment_id', 'user_id'],
        'certificates' => ['user_id', 'course_id'],
        'lesson_progress' => ['enrollment_id', 'lesson_id'],
        'assessment_attempts' => ['assessment_id', 'user_id', 'attempt_number'],
        'learning_path_enrollments' => ['user_id', 'learning_path_id'],
    ];

    private array $checks = [
        'reviews' => ['reviews_rating_range' => 'rating between 1 and 5'],
        'courses' => [
            'courses_price_nonneg' => 'price >= 0',
            'courses_sale_price_nonneg' => 'sale_price is null or sale_price >= 0',
            'courses_passing_score_range' => 'passing_score between 0 and 100',
        ],
        'assessments' => [
            'assessments_passing_score_range' => 'passing_score between 0 and 100',
            'assessments_max_attempts_nonneg' => 'max_attempts >= 0',
        ],
        'assessment_attempts' => ['attempts_percentage_range' => 'percentage between 0 and 100'],
        'enrollments' => ['enrollments_progress_range' => 'overall_progress between 0 and 100'],
        'payments' => ['payments_amount_nonneg' => 'amount >= 0'],
        'subscriptions' => ['subscriptions_price_nonneg' => 'price >= 0'],
        'coupons' => [
            'coupons_discount_nonneg' => 'discount_value >= 0',
            'coupons_percentage_max' => "discount_type <> 'percentage' or discount_value <= 100",
        ],
    ];

    public function up(): void
    {
        foreach ($this->softDeletes as $table) {
            if (Schema::hasTable($table) && !Schema::hasColumn($table, 'deleted_at')) {
                Schema::table($table, fn (Blueprint $t) => $t->softDeletes());
            }
        }

        if (DB::getDriverName() !== 'pgsql') {
            return; // The rest uses Postgres features (partial indexes, triggers, check constraints).
        }

        // --- Unique rules that ignore soft-deleted rows -------------------------------------------
        foreach ($this->partialUniques as $table => $cols) {
            $list = implode(', ', $cols);
            DB::unprepared(sprintf(
                'alter table %1$s drop constraint if exists %1$s_%2$s_unique;'
                . 'create unique index if not exists %1$s_%2$s_active_unique on %1$s (%3$s) where deleted_at is null;',
                $table, implode('_', $cols), $list
            ));
        }

        // --- Unique emails, ignoring capitalisation (Ada@x.com and ada@x.com are the same person) ---
        DB::unprepared('create unique index if not exists users_email_lower_unique on users (lower(email))');

        // --- Foreign keys that were missing ----------------------------------------------------------
        DB::unprepared(<<<'SQL'
            update enrollments set last_lesson_id = null
              where last_lesson_id is not null and last_lesson_id not in (select id from lessons);
            alter table enrollments alter column last_lesson_id type bigint;
            alter table enrollments add constraint enrollments_last_lesson_id_foreign
              foreign key (last_lesson_id) references lessons (id) on delete set null;

            update payments set subscription_id = null
              where subscription_id is not null and subscription_id not in (select id from subscriptions);
            alter table payments add constraint payments_subscription_id_foreign
              foreign key (subscription_id) references subscriptions (id) on delete set null;
            SQL);

        // --- Required fields: every user has a role; deleting a role in use is refused ---------------
        DB::unprepared(<<<'SQL'
            update users set role_id = (select id from roles where name = 'student') where role_id is null;
            alter table users drop constraint users_role_id_foreign;
            alter table users alter column role_id set not null;
            alter table users add constraint users_role_id_foreign
              foreign key (role_id) references roles (id) on delete restrict;
            SQL);

        // --- Value checks -------------------------------------------------------------------------------
        foreach ($this->checks as $table => $rules) {
            foreach ($rules as $name => $expr) {
                DB::unprepared("alter table {$table} add constraint {$name} check ({$expr})");
            }
        }

        // --- created_at / updated_at: always present, always filled, kept honest by the database -------
        DB::unprepared(<<<'SQL'
            create or replace function public.touch_updated_at() returns trigger
            language plpgsql set search_path = '' as $f$
            begin
              new.updated_at := now();
              return new;
            end
            $f$;

            do $do$
            declare t text;
            begin
              for t in
                select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                where n.nspname = 'public' and c.relkind = 'r'
                  and c.relname not in ('cache','cache_locks','jobs','job_batches','failed_jobs','sessions',
                                        'password_reset_tokens','migrations')
              loop
                execute format('alter table public.%I add column if not exists created_at timestamp(0) without time zone', t);
                execute format('alter table public.%I add column if not exists updated_at timestamp(0) without time zone', t);
                execute format('update public.%I set created_at = coalesce(created_at, now()), updated_at = coalesce(updated_at, now())', t);
                execute format('alter table public.%I alter column created_at set default now(), alter column created_at set not null', t);
                execute format('alter table public.%I alter column updated_at set default now(), alter column updated_at set not null', t);
                execute format('drop trigger if exists trg_touch_updated_at on public.%I', t);
                execute format('create trigger trg_touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
              end loop;
            end
            $do$;
            SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                do $do$
                declare t text;
                begin
                  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                           where n.nspname = 'public' and c.relkind = 'r'
                  loop
                    execute format('drop trigger if exists trg_touch_updated_at on public.%I', t);
                  end loop;
                end
                $do$;
                drop function if exists public.touch_updated_at();
                SQL);

            foreach ($this->checks as $table => $rules) {
                foreach (array_keys($rules) as $name) {
                    DB::unprepared("alter table {$table} drop constraint if exists {$name}");
                }
            }

            DB::unprepared(<<<'SQL'
                alter table users alter column role_id drop not null;
                alter table users drop constraint users_role_id_foreign;
                alter table users add constraint users_role_id_foreign
                  foreign key (role_id) references roles (id) on delete set null;
                alter table payments drop constraint if exists payments_subscription_id_foreign;
                alter table enrollments drop constraint if exists enrollments_last_lesson_id_foreign;
                drop index if exists users_email_lower_unique;
                SQL);

            foreach ($this->partialUniques as $table => $cols) {
                $name = $table . '_' . implode('_', $cols);
                DB::unprepared(sprintf(
                    'drop index if exists %1$s_active_unique; alter table %2$s add constraint %1$s_unique unique (%3$s)',
                    $name, $table, implode(', ', $cols)
                ));
            }
        }

        foreach (array_reverse($this->softDeletes) as $table) {
            if (Schema::hasColumn($table, 'deleted_at')) {
                Schema::table($table, fn (Blueprint $t) => $t->dropSoftDeletes());
            }
        }
    }
};
