<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Privacy controls.
 *  - personal_access_tokens: the Sanctum token table was never created by any migration of this project,
 *    so sign-in could not work on a fresh database. Created here (skipped if it already exists).
 *  - user_profiles: guardian contact and consent time for young learners.
 *  - Postgres functions:
 *      erase_user(id)               anonymises one account (right to erasure) and returns the photo path to delete
 *      privacy_purge_expired()      deletes data past its retention period (see docs/DATA-RETENTION.md)
 *      privacy_unverified_users(d)  ids of sign-ups never verified within d days
 */
return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('personal_access_tokens')) {
            Schema::create('personal_access_tokens', function (Blueprint $table) {
                $table->id();
                $table->string('tokenable_type');
                $table->unsignedBigInteger('tokenable_id');
                $table->text('name');
                $table->string('token', 64)->unique();
                $table->text('abilities')->nullable();
                $table->timestamp('last_used_at')->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->timestamps();
                $table->index(['tokenable_type', 'tokenable_id']);
                $table->index('expires_at');
            });
            if (DB::getDriverName() === 'pgsql') {
                DB::statement('alter table personal_access_tokens enable row level security');
                DB::statement('alter table personal_access_tokens alter column created_at set default now(), alter column updated_at set default now(), alter column created_at set not null, alter column updated_at set not null');
            }
        }

        Schema::table('user_profiles', function (Blueprint $table) {
            $table->string('guardian_email', 255)->nullable();
            $table->timestamp('guardian_consent_at')->nullable();
        });

        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            create or replace function public.erase_user(p_user bigint) returns text
            language plpgsql set search_path = '' as $f$
            declare
              v_email text; v_role text; v_avatar text;
            begin
              select u.email, r.name into v_email, v_role
              from public.users u join public.roles r on r.id = u.role_id
              where u.id = p_user and u.deleted_at is null and u.is_active;
              if not found then
                raise exception 'user % not found or already erased', p_user using errcode = 'P0002';
              end if;
              if v_role = 'admin' then
                raise exception 'administrator accounts cannot be erased with this function' using errcode = '42501';
              end if;

              select avatar into v_avatar from public.user_profiles where user_id = p_user and deleted_at is null limit 1;

              -- profile: remove every personal field, keep the (empty) row
              update public.user_profiles set
                avatar = null, headline = null, bio = null, website = null, linkedin = null, twitter = null, github = null,
                location = null, date_of_birth = null, skills = null, interests = null, learning_goals = null,
                notification_preferences = null, privacy_settings = null, guardian_email = null, guardian_consent_at = null
              where user_id = p_user;

              -- purely personal records
              delete from public.notifications where user_id = p_user;
              delete from public.lesson_notes where user_id = p_user;
              delete from public.course_saves where user_id = p_user;
              delete from public.financial_aid_applications where user_id = p_user;
              delete from public.sessions where user_id = p_user;
              delete from public.personal_access_tokens where tokenable_type = 'App\Models\User' and tokenable_id = p_user;
              delete from public.password_reset_tokens where lower(email) = lower(v_email);
              delete from public.contact_messages where lower(email) = lower(v_email);

              -- the account row stays, anonymised, so that grades, certificates, reviews and payment records
              -- keep their links. It can no longer sign in.
              update public.users set
                name = 'Deleted user',
                email = 'deleted-' || p_user || '@deleted.invalid',
                password = '$2y$12$4Cv2FEYVqCB7O2h1g5tXrOpNrCp6SgaOSpL7gFLhlycHKBkOElxBu',
                remember_token = null,
                email_verified_at = null,
                is_active = false,
                two_factor_secret = null, two_factor_recovery_codes = null,
                two_factor_confirmed_at = null, two_factor_last_step = null
              where id = p_user;

              -- (the audit log no longer stores names or e-mail addresses of users, see below)

              return v_avatar;
            end $f$;

            create or replace function public.privacy_unverified_users(p_days int default 30) returns setof bigint
            language sql stable set search_path = '' as $f$
              select u.id from public.users u join public.roles r on r.id = u.role_id
              where u.email_verified_at is null and u.is_active and u.deleted_at is null
                and r.name = 'student' and u.created_at < now() - make_interval(days => p_days)
            $f$;

            create or replace function public.privacy_purge_expired() returns jsonb
            language plpgsql set search_path = '' as $f$
            declare n_sessions int; n_tokens int; n_resets int; n_contact int; n_audit int;
            begin
              delete from public.sessions where last_activity < extract(epoch from now() - interval '30 days');
              get diagnostics n_sessions = row_count;
              delete from public.personal_access_tokens where expires_at is not null and expires_at < now() - interval '7 days';
              get diagnostics n_tokens = row_count;
              delete from public.password_reset_tokens where created_at < now() - interval '1 day';
              get diagnostics n_resets = row_count;
              delete from public.contact_messages where created_at < now() - interval '12 months';
              get diagnostics n_contact = row_count;
              delete from public.audit_logs where created_at < now() - interval '24 months';
              get diagnostics n_audit = row_count;
              return jsonb_build_object('sessions', n_sessions, 'tokens', n_tokens, 'password_resets', n_resets,
                                        'contact_messages', n_contact, 'audit_logs', n_audit);
            end $f$;

            do $d$ begin
              if exists (select 1 from pg_roles where rolname = 'anon') then
                revoke all on function public.erase_user(bigint), public.privacy_unverified_users(int), public.privacy_purge_expired() from anon;
              end if;
              if exists (select 1 from pg_roles where rolname = 'authenticated') then
                revoke all on function public.erase_user(bigint), public.privacy_unverified_users(int), public.privacy_purge_expired() from authenticated;
              end if;
            end $d$;
        SQL);
        // Audit log: user names and e-mail addresses are no longer copied into it (a changed field is still
        // recorded by NAME), so erasing a person never conflicts with the append-only log.
        $this->setAuditUserStrip(true);
        // Rows older than 24 months may be deleted (retention). Newer rows stay tamper-proof.
        DB::unprepared(<<<'SQL'
            create or replace function public.audit_logs_refuse_change() returns trigger
            language plpgsql set search_path = '' as $f$
            begin
              if tg_op = 'DELETE' and old.created_at < now() - interval '24 months' then
                return old;
              end if;
              raise exception 'audit_logs is append-only (% refused)', tg_op;
            end
            $f$;
        SQL);
        DB::statement('revoke all on function public.erase_user(bigint), public.privacy_unverified_users(int), public.privacy_purge_expired() from public');
    }


    private const STRIP_LINE = "  v_old jsonb; v_new jsonb; v_changed text[];\nbegin\n";
    private const STRIP_USERS = "  v_old jsonb; v_new jsonb; v_changed text[];\nbegin\n  if tg_table_name = 'users' then v_strip := v_strip || array['name', 'email']; end if;\n";

    private function setAuditUserStrip(bool $on): void
    {
        $def = DB::selectOne("select pg_get_functiondef('public.audit_row_change()'::regprocedure) as d")->d;
        [$from, $to] = $on ? [self::STRIP_LINE, self::STRIP_USERS] : [self::STRIP_USERS, self::STRIP_LINE];
        if (!str_contains($def, $from)) {
            if (str_contains($def, $to)) {
                return;
            }
            throw new \RuntimeException('audit_row_change() has an unexpected layout; refusing to guess.');
        }
        DB::unprepared(str_replace($from, $to, $def));
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            $this->setAuditUserStrip(false);
            DB::unprepared("create or replace function public.audit_logs_refuse_change() returns trigger language plpgsql set search_path = '' as \$f\$ begin raise exception 'audit_logs is append-only (% refused)', tg_op; end \$f\$;");
            DB::unprepared('drop function if exists public.erase_user(bigint); drop function if exists public.privacy_unverified_users(int); drop function if exists public.privacy_purge_expired();');
        }
        Schema::table('user_profiles', function (Blueprint $table) {
            $table->dropColumn(['guardian_email', 'guardian_consent_at']);
        });
        // personal_access_tokens is intentionally kept: dropping it would sign everyone out.
    }
};
