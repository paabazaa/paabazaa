-- Read-only health check for the checklist. Run against any environment:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/ops/verify.sql
-- Every row should say PASS. Anything else lists what to fix in the detail column.
with framework(name) as (values ('cache'),('cache_locks'),('jobs'),('job_batches'),('failed_jobs'),('sessions'),('password_reset_tokens'),('personal_access_tokens'),('migrations')),
-- *_id columns that are intentionally NOT foreign keys: ids issued by Stripe/Paystack, a polymorphic
-- reference, and the audit log (which must outlive the rows and users it describes).
exceptions(e) as (values ('audit_logs.actor_id'),('audit_logs.record_id'),('notifications.notifiable_id'),('subscriptions.stripe_price_id'),
  ('user_subscriptions.gateway_subscription_id'),('user_subscriptions.gateway_customer_id'),('payments.gateway_transaction_id'),('payments.gateway_customer_id')),
app_tables as (
  select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relname not in (select name from framework)
),
checks as (
  select 1 as n, 'Row level security on every table' as item,
    (select count(*) from pg_tables t where t.schemaname = 'public' and not t.rowsecurity) as bad,
    (select coalesce(string_agg(tablename, ', '), '') from pg_tables where schemaname = 'public' and not rowsecurity) as detail
  union all select 3, 'Every foreign key column has an index',
    (select count(*) from pg_constraint c join pg_namespace n on n.oid = c.connamespace where c.contype = 'f' and n.nspname = 'public'
       and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indisvalid
         and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] = c.conkey)),
    (select coalesce(string_agg(conname, ', '), '') from pg_constraint c join pg_namespace n on n.oid = c.connamespace where c.contype = 'f' and n.nspname = 'public'
       and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indisvalid
         and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] = c.conkey))
  union all select 3, 'Search indexes (trigram) exist',
    case when (select count(*) from pg_indexes where schemaname = 'public' and indexname like '%\_trgm') = 15 then 0 else 1 end,
    (select count(*) || ' found, 15 expected' from pg_indexes where schemaname = 'public' and indexname like '%\_trgm')
  union all select 4, 'created_at and updated_at on every app table, never empty',
    (select count(*) from app_tables t where
       not exists (select 1 from pg_attribute a where a.attrelid = t.oid and a.attname = 'created_at' and a.attnotnull and not a.attisdropped)
    or not exists (select 1 from pg_attribute a where a.attrelid = t.oid and a.attname = 'updated_at' and a.attnotnull and not a.attisdropped)),
    (select coalesce(string_agg(relname, ', '), '') from app_tables t where
       not exists (select 1 from pg_attribute a where a.attrelid = t.oid and a.attname = 'created_at' and a.attnotnull and not a.attisdropped)
    or not exists (select 1 from pg_attribute a where a.attrelid = t.oid and a.attname = 'updated_at' and a.attnotnull and not a.attisdropped))
  union all select 5, 'Soft deletes (deleted_at) on user-facing tables',
    (select count(*) from (values ('users'),('user_profiles'),('categories'),('courses'),('modules'),('lessons'),('enrollments'),('lesson_progress'),('assessments'),('questions'),('assessment_attempts'),('certificates'),('learning_paths'),('learning_path_enrollments'),('forums'),('forum_posts'),('payments'),('subscriptions'),('user_subscriptions'),('reviews'),('coupons'),('organizations'),('course_sessions'),('peer_reviews'),('lesson_notes'),('financial_aid_applications'),('teams'),('team_members'),('completion_certificates')) v(t)
       where not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = v.t and column_name = 'deleted_at')),
    'missing deleted_at on listed tables'
  union all select 6, 'Required fields are NOT NULL (users.role_id, name, email, password)',
    (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'users'
       and column_name in ('role_id','name','email','password') and is_nullable = 'YES'), 'a required users column allows NULL'
  union all select 7, 'Unique emails, ignoring capitalisation',
    case when exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'users_email_lower_unique') then 0 else 1 end, 'users_email_lower_unique missing'
  union all select 8, 'Every *_id column is a foreign key (or listed as an exception)',
    (select count(*) from information_schema.columns c where c.table_schema = 'public' and c.column_name like '%\_id'
       and c.table_name not in (select name from framework) and (c.table_name || '.' || c.column_name) not in (select e from exceptions)
       and not exists (select 1 from pg_constraint k join pg_class r on r.oid = k.conrelid join pg_attribute a on a.attrelid = r.oid and a.attnum = any(k.conkey)
                       where k.contype = 'f' and r.relname = c.table_name and a.attname = c.column_name)),
    (select coalesce(string_agg(c.table_name || '.' || c.column_name, ', '), '') from information_schema.columns c where c.table_schema = 'public' and c.column_name like '%\_id'
       and c.table_name not in (select name from framework) and (c.table_name || '.' || c.column_name) not in (select e from exceptions)
       and not exists (select 1 from pg_constraint k join pg_class r on r.oid = k.conrelid join pg_attribute a on a.attrelid = r.oid and a.attnum = any(k.conkey)
                       where k.contype = 'f' and r.relname = c.table_name and a.attname = c.column_name))
  union all select 13, 'Audit trigger on the 22 important tables, log is append-only',
    case when (select count(*) from pg_trigger where tgname = 'trg_audit' and not tgisinternal) = 22
          and (select count(*) from pg_trigger where tgname like 'audit_logs_no_%') = 2 then 0 else 1 end,
    (select count(*) || ' audit triggers' from pg_trigger where tgname = 'trg_audit')
)
select n as "#", item, case when bad = 0 then 'PASS' else 'FAIL' end as result, case when bad = 0 then '' else detail end as detail from checks order by n, item;
