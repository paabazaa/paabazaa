<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Security remediation:
 *  - admin MFA columns on users (secret is stored encrypted by the app; recovery codes are hashed)
 *  - one coupon redemption per payment
 *  - Postgres: coupon limits enforced by the database itself (row lock + count), so parallel
 *    requests cannot redeem one coupon more often than allowed, whatever the application does
 *  - Postgres: sane coupon values and a "completed payment must carry a provider transaction id" check
 *  - the audit log never stores MFA secrets
 */
return new class extends Migration
{
    private const OLD_STRIP = "array['password', 'remember_token', 'gateway_response']";
    private const NEW_STRIP = "array['password', 'remember_token', 'gateway_response', 'two_factor_secret', 'two_factor_recovery_codes']";

    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('two_factor_secret')->nullable();
            $table->text('two_factor_recovery_codes')->nullable();
            $table->timestamp('two_factor_confirmed_at')->nullable();
            $table->unsignedBigInteger('two_factor_last_step')->nullable();
        });

        Schema::table('coupon_usages', function (Blueprint $table) {
            $table->unique('payment_id', 'coupon_usages_payment_id_unique');
        });

        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            alter table public.coupons add constraint coupons_used_count_nonneg check (used_count >= 0);
            alter table public.coupons add constraint coupons_percentage_max_100 check (discount_type <> 'percentage' or discount_value <= 100) not valid;
            alter table public.coupons add constraint coupons_per_user_positive check (usage_limit_per_user >= 1) not valid;
            alter table public.payments add constraint payments_completed_needs_provider_id
              check (status <> 'completed' or (gateway_transaction_id is not null and paid_at is not null)) not valid;

            create or replace function public.coupon_usage_enforce_limits() returns trigger
            language plpgsql set search_path = '' as $f$
            declare
              c record; total integer; per_user integer;
            begin
              -- Lock the coupon row: concurrent redemptions of the same coupon queue up here.
              select usage_limit, usage_limit_per_user, is_active into c from public.coupons where id = new.coupon_id for update;
              if not found then
                raise exception 'coupon % does not exist', new.coupon_id using errcode = '23503';
              end if;
              select count(*) into total from public.coupon_usages where coupon_id = new.coupon_id;
              if c.usage_limit is not null and total >= c.usage_limit then
                raise exception 'coupon usage limit reached' using errcode = '23514';
              end if;
              select count(*) into per_user from public.coupon_usages where coupon_id = new.coupon_id and user_id = new.user_id;
              if per_user >= coalesce(c.usage_limit_per_user, 1) then
                raise exception 'coupon per-user limit reached' using errcode = '23514';
              end if;
              return new;
            end
            $f$;

            create trigger trg_coupon_usage_limits before insert on public.coupon_usages
              for each row execute function public.coupon_usage_enforce_limits();
            SQL);

        $this->setAuditStrip(self::OLD_STRIP, self::NEW_STRIP);
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                drop trigger if exists trg_coupon_usage_limits on public.coupon_usages;
                drop function if exists public.coupon_usage_enforce_limits();
                alter table public.payments drop constraint if exists payments_completed_needs_provider_id;
                alter table public.coupons drop constraint if exists coupons_per_user_positive;
                alter table public.coupons drop constraint if exists coupons_percentage_max_100;
                alter table public.coupons drop constraint if exists coupons_used_count_nonneg;
                SQL);
            $this->setAuditStrip(self::NEW_STRIP, self::OLD_STRIP);
        }

        Schema::table('coupon_usages', function (Blueprint $table) {
            $table->dropUnique('coupon_usages_payment_id_unique');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['two_factor_secret', 'two_factor_recovery_codes', 'two_factor_confirmed_at', 'two_factor_last_step']);
        });
    }

    /** Edits only the redaction list inside the CURRENT audit function, so later changes to it are never overwritten. */
    private function setAuditStrip(string $from, string $to): void
    {
        $def = DB::selectOne("select pg_get_functiondef('public.audit_row_change()'::regprocedure) as d")->d;
        if (!str_contains($def, $from)) {
            if (str_contains($def, $to)) {
                return; // already in the wanted state
            }
            throw new \RuntimeException('audit_row_change() has an unexpected redaction list; refusing to guess.');
        }
        DB::unprepared(str_replace($from, $to, $def));
    }
};
