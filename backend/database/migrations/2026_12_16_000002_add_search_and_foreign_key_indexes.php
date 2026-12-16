<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * Indexes for the columns the app searches (the API does LIKE '%word%', which a normal index cannot
 * help; trigram indexes can) and for every foreign key column that had no index of its own.
 * Postgres does not index foreign keys automatically, so deleting a parent row scans the child table.
 */
return new class extends Migration
{
    /** table => columns searched with LIKE. Expressions are allowed (json columns searched as text). */
    private array $search = [
        'courses' => ['title', 'short_description', 'description', '(skills_gained::text)'],
        'users' => ['name'],
        'user_profiles' => ['headline', 'bio', '(skills::text)'],
        'forum_posts' => ['title', 'content'],
        'forums' => ['title'],
        'categories' => ['name'],
        'learning_paths' => ['title'],
    ];

    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared('create extension if not exists pg_trgm');

        // The extension may live in "public" or, on Supabase, in "extensions". Find where.
        $schema = DB::selectOne(
            "select n.nspname as s from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_trgm'"
        )->s;
        $ops = '"' . $schema . '".gin_trgm_ops';

        foreach ($this->search as $table => $columns) {
            foreach ($columns as $col) {
                $name = $table . '_' . preg_replace('/[^a-z_]/', '', str_replace('::text', '', $col)) . '_trgm';
                DB::unprepared("create index if not exists {$name} on {$table} using gin ({$col} {$ops})");
            }
        }

        // Newest published courses (the home page and the course list sort on this).
        DB::unprepared(
            "create index if not exists courses_published_at_idx on courses (published_at desc)
             where status = 'published' and deleted_at is null"
        );

        // Every foreign key whose columns are not already the start of some index.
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
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            do $do$
            declare r record;
            begin
              for r in select indexname from pg_indexes
                       where schemaname = 'public' and (indexname like '%\_trgm' or indexname like '%\_foreign\_idx'
                                                        or indexname = 'courses_published_at_idx')
              loop
                execute format('drop index if exists public.%I', r.indexname);
              end loop;
            end
            $do$;
            SQL);
    }
};
