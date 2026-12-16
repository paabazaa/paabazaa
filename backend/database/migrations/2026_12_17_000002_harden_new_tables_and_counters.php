<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * Brings the tables from 000001 up to the same standard as the rest (timestamps enforced, row level
 * security, indexes on foreign keys, audit log) and adds the automatic course counters.
 * Every step is safe to run again; it covers existing tables too.
 */
return new class extends Migration
{
    private array $newAudited = ['organizations', 'course_instructors', 'financial_aid_applications', 'teams', 'team_members', 'peer_reviews'];

    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        // --- 1. updated_at trigger that ignores the automatic counters -------------------------------
        // Otherwise every new enrolment would change the course's "last updated" time.
        DB::unprepared(<<<'SQL'
            create or replace function public.touch_updated_at() returns trigger
            language plpgsql set search_path = '' as $f$
            declare skip text[] := array['updated_at','cached_rating_avg','cached_rating_count','cached_enrollment_count'];
            begin
              if tg_op = 'UPDATE' and (to_jsonb(new) - skip) = (to_jsonb(old) - skip) then
                return new;
              end if;
              new.updated_at := now();
              return new;
            end
            $f$;

            -- The audit log should not record the automatic counters either.
            create or replace function public.audit_row_change() returns trigger
            language plpgsql set search_path = '' as $f$
            declare
              v_strip text[] := array['password', 'remember_token', 'gateway_response'];
              v_old jsonb; v_new jsonb; v_changed text[];
            begin
              if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
              if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;

              if tg_op = 'UPDATE' then
                select array_agg(n.key order by n.key) into v_changed
                from jsonb_each(v_new) n
                where n.key not in ('updated_at', 'remember_token')
                  and n.key not like 'cached\_%'
                  and v_old -> n.key is distinct from n.value;
                if v_changed is null then
                  return null;
                end if;
              end if;

              insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_fields, actor_id)
              values (tg_table_name, coalesce(v_new ->> 'id', v_old ->> 'id'), tg_op,
                      v_old - v_strip, v_new - v_strip, v_changed,
                      nullif(current_setting('app.user_id', true), '')::bigint);
              return null;
            end
            $f$;
            SQL);

        // --- 2. timestamps and row level security on every table, including the new ones ------------
        DB::unprepared(<<<'SQL'
            do $do$
            declare t text;
            begin
              for t in
                select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                where n.nspname = 'public' and c.relkind = 'r'
                  and c.relname not in ('cache','cache_locks','jobs','job_batches','failed_jobs','sessions',
                                        'password_reset_tokens','migrations','audit_logs')
              loop
                execute format('update public.%I set created_at = coalesce(created_at, now()), updated_at = coalesce(updated_at, now()) where created_at is null or updated_at is null', t);
                execute format('alter table public.%I alter column created_at set default now(), alter column created_at set not null', t);
                execute format('alter table public.%I alter column updated_at set default now(), alter column updated_at set not null', t);
                execute format('drop trigger if exists trg_touch_updated_at on public.%I', t);
                execute format('create trigger trg_touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
              end loop;

              for t in select tablename from pg_tables where schemaname = 'public'
              loop
                execute format('alter table public.%I enable row level security', t);
              end loop;

              if exists (select 1 from pg_roles where rolname = 'anon') then
                revoke all on all tables in schema public from anon;
                revoke all on all sequences in schema public from anon;
              end if;
              if exists (select 1 from pg_roles where rolname = 'authenticated') then
                revoke all on all tables in schema public from authenticated;
                revoke all on all sequences in schema public from authenticated;
              end if;
            end
            $do$;
            SQL);

        // --- 3. indexes: every new foreign key, plus search on the new name columns ------------------
        DB::unprepared(<<<'SQL'
            do $do$
            declare r record;
            begin
              for r in
                select c.conrelid::regclass as tbl, c.conname,
                       (select string_agg(quote_ident(a.attname), ', ' order by k.ord)
                          from unnest(c.conkey) with ordinality k(attnum, ord)
                          join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum) as cols
                from pg_constraint c join pg_namespace n on n.oid = c.connamespace
                where c.contype = 'f' and n.nspname = 'public'
                  and not exists (
                    select 1 from pg_index i
                    where i.indrelid = c.conrelid and i.indisvalid
                      and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] = c.conkey)
              loop
                execute format('create index if not exists %I on %s (%s)', left(r.conname, 55) || '_idx', r.tbl, r.cols);
              end loop;
            end
            $do$;
            SQL);

        $schema = DB::selectOne(
            "select n.nspname as s from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_trgm'"
        )->s;
        DB::unprepared("create index if not exists organizations_name_trgm on organizations using gin (name \"{$schema}\".gin_trgm_ops)");
        DB::unprepared("create index if not exists skills_name_trgm on skills using gin (name \"{$schema}\".gin_trgm_ops)");
        // Browsing: most popular and best rated courses.
        DB::unprepared(
            "create index if not exists courses_popular_idx on courses (cached_enrollment_count desc) where status = 'published' and deleted_at is null;
             create index if not exists courses_rated_idx on courses (cached_rating_avg desc, cached_rating_count desc) where status = 'published' and deleted_at is null"
        );

        // --- 4. audit log on the new important tables ------------------------------------------------
        foreach ($this->newAudited as $table) {
            DB::unprepared(
                "drop trigger if exists trg_audit on public.{$table};
                 create trigger trg_audit after insert or update or delete on public.{$table}
                 for each row execute function public.audit_row_change()"
            );
        }

        // --- 5. automatic course counters (enrolment count, rating average, rating count) -----------
        DB::unprepared(<<<'SQL'
            create or replace function public.refresh_course_counters(p_course bigint) returns void
            language sql set search_path = '' as $f$
              update public.courses c set
                cached_enrollment_count = (select count(*) from public.enrollments e where e.course_id = c.id and e.deleted_at is null),
                cached_rating_count     = (select count(*) from public.reviews r where r.course_id = c.id and r.deleted_at is null),
                cached_rating_avg       = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r
                                                    where r.course_id = c.id and r.deleted_at is null), 0)
              where c.id = p_course
            $f$;

            create or replace function public.course_counters_changed() returns trigger
            language plpgsql set search_path = '' as $f$
            begin
              if tg_op in ('INSERT', 'UPDATE') then
                perform public.refresh_course_counters(new.course_id);
              end if;
              if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.course_id is distinct from new.course_id) then
                perform public.refresh_course_counters(old.course_id);
              end if;
              return null;
            end
            $f$;

            drop trigger if exists trg_course_counters on public.enrollments;
            create trigger trg_course_counters after insert or update or delete on public.enrollments
              for each row execute function public.course_counters_changed();
            drop trigger if exists trg_course_counters on public.reviews;
            create trigger trg_course_counters after insert or update or delete on public.reviews
              for each row execute function public.course_counters_changed();

            select public.refresh_course_counters(id) from public.courses;
            SQL);

        // --- 6. every new course lists its creator as lead instructor -----------------------------------
        DB::unprepared(<<<'SQL'
            create or replace function public.course_add_lead_instructor() returns trigger
            language plpgsql set search_path = '' as $f$
            begin
              insert into public.course_instructors (course_id, user_id, role, sort_order)
              values (new.id, new.instructor_id, 'lead', 0)
              on conflict (course_id, user_id) do nothing;
              return null;
            end
            $f$;
            drop trigger if exists trg_course_lead_instructor on public.courses;
            create trigger trg_course_lead_instructor after insert on public.courses
              for each row execute function public.course_add_lead_instructor();
            SQL);

        // --- 7. a learner may not grade their own work ---------------------------------------------------
        DB::unprepared(<<<'SQL'
            create or replace function public.peer_review_no_self() returns trigger
            language plpgsql set search_path = '' as $f$
            begin
              if exists (select 1 from public.assessment_attempts a
                         where a.id = new.assessment_attempt_id and a.user_id = new.reviewer_id) then
                raise exception 'a learner cannot review their own submission';
              end if;
              return new;
            end
            $f$;
            drop trigger if exists trg_peer_review_no_self on public.peer_reviews;
            create trigger trg_peer_review_no_self before insert or update of reviewer_id, assessment_attempt_id
              on public.peer_reviews for each row execute function public.peer_review_no_self();
            SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            drop trigger if exists trg_peer_review_no_self on public.peer_reviews;
            drop function if exists public.peer_review_no_self();
            drop trigger if exists trg_course_lead_instructor on public.courses;
            drop function if exists public.course_add_lead_instructor();
            drop trigger if exists trg_course_counters on public.enrollments;
            drop trigger if exists trg_course_counters on public.reviews;
            drop function if exists public.course_counters_changed();
            drop function if exists public.refresh_course_counters(bigint);
            drop index if exists public.courses_popular_idx, public.courses_rated_idx;
            SQL);

        foreach ($this->newAudited as $table) {
            DB::unprepared("drop trigger if exists trg_audit on public.{$table}");
        }
        // The helper functions revert to their previous definitions (see migrations 000001 and 000003).
        DB::unprepared(<<<'SQL'
            create or replace function public.touch_updated_at() returns trigger
            language plpgsql set search_path = '' as $f$
            begin
              new.updated_at := now();
              return new;
            end
            $f$;
            SQL);
    }
};
