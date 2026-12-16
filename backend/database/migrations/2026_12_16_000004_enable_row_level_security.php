<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * Row level security on every table in the public schema.
 *
 * How this app is wired: the browser only ever talks to the Laravel API. Laravel connects to the
 * database as the table OWNER, and owners are not subject to row level security. So:
 *   - RLS is switched on for every table, with NO policies. Anyone reaching the database through
 *     Supabase's public API (the "anon" or "authenticated" roles) sees nothing and can change nothing.
 *   - Laravel keeps working exactly as before. Which student may see which row is still decided in
 *     Laravel's code, because that is the only door in.
 * If you ever let the browser talk to Supabase directly, you must add real policies first.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            do $do$
            declare t text;
            begin
              for t in select tablename from pg_tables where schemaname = 'public'
              loop
                execute format('alter table public.%I enable row level security', t);
              end loop;

              -- Supabase's public API roles must not hold privileges on our tables or sequences.
              if exists (select 1 from pg_roles where rolname = 'anon') then
                revoke all on all tables in schema public from anon;
                revoke all on all sequences in schema public from anon;
                alter default privileges in schema public revoke all on tables from anon;
                alter default privileges in schema public revoke all on sequences from anon;
              end if;
              if exists (select 1 from pg_roles where rolname = 'authenticated') then
                revoke all on all tables in schema public from authenticated;
                revoke all on all sequences in schema public from authenticated;
                alter default privileges in schema public revoke all on tables from authenticated;
                alter default privileges in schema public revoke all on sequences from authenticated;
              end if;
            end
            $do$;
            SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            do $do$
            declare t text;
            begin
              for t in select tablename from pg_tables where schemaname = 'public'
              loop
                execute format('alter table public.%I disable row level security', t);
              end loop;
            end
            $do$;
            SQL);
    }
};
