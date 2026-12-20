<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Every student gets a permanent, unique student ID such as STU-000042 (built from their user id).
 * The ID is also copied onto each certificate when it is issued, like the student's name.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('student_number', 20)->nullable()->unique()->after('email');
        });
        Schema::table('certificates', function (Blueprint $table) {
            $table->string('student_number', 20)->nullable()->after('student_name');
        });

        // Existing users (including soft-deleted ones, so IDs are never reused) and their certificates.
        $pad = DB::getDriverName() === 'pgsql'
            ? "'STU-' || lpad(%s::text, 6, '0')"
            : "'STU-' || substr('000000' || %s, -6)";
        DB::statement('update users set student_number = ' . sprintf($pad, 'id') . ' where student_number is null');
        DB::statement('update certificates set student_number = ' . sprintf($pad, 'user_id') . ' where student_number is null');

        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                alter table public.users alter column student_number set not null;
                alter table public.users add constraint users_student_number_format_check
                  check (student_number ~ '^STU-[0-9]{6,}$');

                -- New users get their ID automatically, whichever way they are created.
                create or replace function public.set_student_number() returns trigger
                language plpgsql set search_path = '' as $f$
                begin
                  if new.student_number is null then
                    new.student_number := 'STU-' || lpad(new.id::text, 6, '0');
                  end if;
                  return new;
                end
                $f$;
                drop trigger if exists trg_users_student_number on public.users;
                create trigger trg_users_student_number before insert on public.users
                  for each row execute function public.set_student_number();

                -- A student ID never changes once given.
                create or replace function public.student_number_immutable() returns trigger
                language plpgsql set search_path = '' as $f$
                begin
                  if new.student_number is distinct from old.student_number then
                    raise exception 'student_number cannot be changed';
                  end if;
                  return new;
                end
                $f$;
                drop trigger if exists trg_users_student_number_immutable on public.users;
                create trigger trg_users_student_number_immutable before update on public.users
                  for each row execute function public.student_number_immutable();
                SQL);
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                drop trigger if exists trg_users_student_number_immutable on public.users;
                drop function if exists public.student_number_immutable();
                drop trigger if exists trg_users_student_number on public.users;
                drop function if exists public.set_student_number();
                alter table public.users drop constraint if exists users_student_number_format_check;
                SQL);
        }
        Schema::table('certificates', fn (Blueprint $t) => $t->dropColumn('student_number'));
        // Dropping the column also drops its unique index.
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('student_number'));
    }
};
