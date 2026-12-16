<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * Audit log for important changes. A database trigger writes one row for every insert, update and
 * delete on the tables listed below, whoever makes the change (the API, an admin in SQL, a script).
 *
 *  - Passwords, remember tokens and raw payment gateway responses are never copied into the log;
 *    if one of them changes, only its NAME appears in changed_fields.
 *  - Who did it: the API sets app.user_id for the length of each request (see SetAuditActor).
 *    actor_id is NULL for changes made outside a request (console, SQL editor, queue).
 *  - The log is append-only: updates, deletes and truncates are refused by the database.
 */
return new class extends Migration
{
    private array $audited = [
        'users', 'roles', 'courses', 'enrollments', 'payments', 'subscriptions', 'user_subscriptions',
        'coupons', 'coupon_usages', 'certificates', 'assessment_attempts', 'reviews', 'categories',
        'learning_paths', 'learning_path_enrollments',
    ];

    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            create table public.audit_logs (
              id bigserial primary key,
              table_name text not null,
              record_id text,
              action text not null check (action in ('INSERT','UPDATE','DELETE')),
              old_data jsonb,
              new_data jsonb,
              changed_fields text[],
              actor_id bigint,
              created_at timestamp(0) without time zone not null default now(),
              updated_at timestamp(0) without time zone not null default now()
            );
            create index audit_logs_table_record_idx on public.audit_logs (table_name, record_id);
            create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
            create index audit_logs_created_at_idx on public.audit_logs (created_at desc);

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
                where n.key not in ('updated_at', 'remember_token') and v_old -> n.key is distinct from n.value;
                if v_changed is null then
                  return null; -- nothing but bookkeeping columns moved
                end if;
              end if;

              insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_fields, actor_id)
              values (tg_table_name, coalesce(v_new ->> 'id', v_old ->> 'id'), tg_op,
                      v_old - v_strip, v_new - v_strip, v_changed,
                      nullif(current_setting('app.user_id', true), '')::bigint);
              return null;
            end
            $f$;

            create or replace function public.audit_logs_refuse_change() returns trigger
            language plpgsql set search_path = '' as $f$
            begin
              raise exception 'audit_logs is append-only (% refused)', tg_op;
            end
            $f$;

            create trigger audit_logs_no_update_delete before update or delete on public.audit_logs
              for each row execute function public.audit_logs_refuse_change();
            create trigger audit_logs_no_truncate before truncate on public.audit_logs
              for each statement execute function public.audit_logs_refuse_change();
            SQL);

        foreach ($this->audited as $table) {
            DB::unprepared(
                "create trigger trg_audit after insert or update or delete on public.{$table}
                 for each row execute function public.audit_row_change()"
            );
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        foreach ($this->audited as $table) {
            DB::unprepared("drop trigger if exists trg_audit on public.{$table}");
        }
        DB::unprepared(<<<'SQL'
            drop trigger if exists audit_logs_no_update_delete on public.audit_logs;
            drop trigger if exists audit_logs_no_truncate on public.audit_logs;
            drop table if exists public.audit_logs;
            drop function if exists public.audit_row_change();
            drop function if exists public.audit_logs_refuse_change();
            SQL);
    }
};
