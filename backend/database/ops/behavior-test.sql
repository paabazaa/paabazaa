-- Proves the protections actually refuse bad data. Runs inside a transaction and rolls back, so it
-- leaves nothing behind. Run on a DEV or scratch database, never live:
--   psql "$DEV_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/ops/behavior-test.sql
begin;
create temp table results (n serial, outcome text);
create function pg_temp.must_fail(label text, stmt text) returns void language plpgsql as $f$
begin
  execute stmt;
  insert into results(outcome) values ('FAIL  ' || label || '  (bad data was accepted)');
exception when others then
  insert into results(outcome) values ('PASS  ' || label || '   [' || left(sqlerrm, 90) || ']');
end $f$;
create function pg_temp.must_work(label text, stmt text) returns void language plpgsql as $f$
begin
  execute stmt;
  insert into results(outcome) values ('PASS  ' || label);
exception when others then
  insert into results(outcome) values ('FAIL  ' || label || '  (' || sqlerrm || ')');
end $f$;
create function pg_temp.expect(label text, cond boolean) returns void language plpgsql as $f$
begin
  insert into results(outcome) values (case when coalesce(cond, false) then 'PASS  ' else 'FAIL  ' end || label);
end $f$;

-- fixtures
insert into users (name, email, password, role_id) values ('Ada Test', 'ada@example.test', 'hash-secret', (select id from roles where name = 'student'));
insert into categories (name, slug) values ('Cat', 'cat');
insert into courses (title, slug, short_description, description, instructor_id, category_id)
  values ('C', 'c', 's', 'd', (select id from users limit 1), (select id from categories limit 1));
insert into enrollments (user_id, course_id) values ((select id from users limit 1), (select id from courses limit 1));

-- 7 unique emails / 6 required fields / 8 foreign keys / checks
select pg_temp.must_fail('7  same email in different capitals is refused',
  $$insert into users (name,email,password,role_id) values ('X','ADA@Example.test','p',(select id from roles limit 1))$$);
select pg_temp.must_fail('6  user without a role is refused',
  $$insert into users (name,email,password) values ('X','nr@example.test','p')$$);
select pg_temp.must_fail('6  user without a name is refused',
  $$insert into users (email,password,role_id) values ('nn@example.test','p',(select id from roles limit 1))$$);
select pg_temp.must_fail('8  enrollment for a course that does not exist is refused',
  $$insert into enrollments (user_id,course_id) values ((select id from users limit 1), 999999)$$);
select pg_temp.must_fail('8  last_lesson_id must point at a real lesson',
  $$update enrollments set last_lesson_id = 999999$$);
select pg_temp.must_fail('6  review rating 9 is refused',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses limit 1),(select id from users limit 1),(select id from enrollments limit 1),9)$$);
select pg_temp.must_fail('6  negative course price is refused', $$update courses set price = -5$$);
select pg_temp.must_fail('6  a role in use cannot be deleted', $$delete from roles where name = 'student'$$);

-- 5 soft deletes: a deleted review must not block writing a new one, but two live ones are still refused
select pg_temp.must_work('5  first review accepted',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses limit 1),(select id from users limit 1),(select id from enrollments limit 1),5)$$);
select pg_temp.must_fail('5  second live review for the same enrollment is refused',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses limit 1),(select id from users limit 1),(select id from enrollments limit 1),4)$$);
update reviews set deleted_at = now();
select pg_temp.must_work('5  after soft-deleting, a new review is accepted',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses limit 1),(select id from users limit 1),(select id from enrollments limit 1),4)$$);

-- 4 timestamps
insert into categories (name, slug, created_at, updated_at) values ('Old', 'old', '2000-01-01', '2000-01-01');
update categories set name = 'Old2' where slug = 'old';
select pg_temp.expect('4  updated_at moves forward on update, created_at stays',
  (select updated_at > '2000-01-02' and created_at = '2000-01-01' from categories where slug = 'old'));

-- 13 audit log
select set_config('app.user_id', (select id::text from users limit 1), true);
update users set name = 'Ada Renamed';
select pg_temp.expect('13 rename recorded with who did it and which field',
  exists (select 1 from audit_logs where table_name = 'users' and action = 'UPDATE' and changed_fields = array['name']
          and actor_id = (select id from users limit 1)));
update users set password = 'new-secret-hash';
select pg_temp.expect('13 password change recorded by field name only',
  exists (select 1 from audit_logs where table_name = 'users' and changed_fields = array['password']));
select pg_temp.expect('13 password values never appear in the log',
  not exists (select 1 from audit_logs where old_data::text like '%secret%' or new_data::text like '%secret%'));
select count(*) as before_count from audit_logs \gset
update users set updated_at = now();
select pg_temp.expect('13 bookkeeping-only updates are not logged', (select count(*) from audit_logs) = :before_count);
select pg_temp.expect('13 inserts are logged', exists (select 1 from audit_logs where table_name = 'courses' and action = 'INSERT'));
select pg_temp.must_fail('13 log entries cannot be edited', $$update audit_logs set action = 'INSERT'$$);
select pg_temp.must_fail('13 log entries cannot be deleted', $$delete from audit_logs$$);
select pg_temp.must_fail('13 log cannot be truncated', $$truncate audit_logs$$);

-- 1 row level security, as a role that is not the owner (what the public API would be)
create role rls_probe nologin;
grant select, insert on users to rls_probe;
grant usage on all sequences in schema public to rls_probe;
set local role rls_probe;
do $$ begin
  perform set_config('t.visible', (select count(*) from users)::text, true);
  begin
    insert into users (name,email,password,role_id) values ('Evil','evil@example.test','p',1);
    perform set_config('t.insert', 'allowed', true);
  exception when others then
    perform set_config('t.insert', 'refused', true);
  end;
end $$;
reset role;
select pg_temp.expect('1  outside role sees zero users although they exist',
  current_setting('t.visible') = '0' and (select count(*) from users) > 0);
select pg_temp.expect('1  outside role cannot insert a user', current_setting('t.insert') = 'refused');

select outcome from results order by n;
select case when count(*) filter (where outcome like 'FAIL%') = 0 then 'ALL ' || count(*) || ' BEHAVIOUR CHECKS PASSED'
            else count(*) filter (where outcome like 'FAIL%') || ' FAILED' end as summary from results;
rollback;
