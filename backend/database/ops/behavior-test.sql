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
  values ('C', 'c', 's', 'd', (select id from users where email = 'ada@example.test'), (select id from categories where slug = 'cat'));
insert into enrollments (user_id, course_id) values ((select id from users where email = 'ada@example.test'), (select id from courses where slug = 'c'));

-- 7 unique emails / 6 required fields / 8 foreign keys / checks
select pg_temp.must_fail('7  same email in different capitals is refused',
  $$insert into users (name,email,password,role_id) values ('X','ADA@Example.test','p',(select id from roles limit 1))$$);
select pg_temp.must_fail('6  user without a role is refused',
  $$insert into users (name,email,password) values ('X','nr@example.test','p')$$);
select pg_temp.must_fail('6  user without a name is refused',
  $$insert into users (email,password,role_id) values ('nn@example.test','p',(select id from roles limit 1))$$);
select pg_temp.must_fail('8  enrollment for a course that does not exist is refused',
  $$insert into enrollments (user_id,course_id) values ((select id from users where email = 'ada@example.test'), 999999)$$);
select pg_temp.must_fail('8  last_lesson_id must point at a real lesson',
  $$update enrollments set last_lesson_id = 999999$$);
select pg_temp.must_fail('6  review rating 9 is refused',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses where slug = 'c'),(select id from users where email = 'ada@example.test'),(select id from enrollments limit 1),9)$$);
select pg_temp.must_fail('6  negative course price is refused', $$update courses set price = -5$$);
select pg_temp.must_fail('6  a role in use cannot be deleted', $$delete from roles where name = 'student'$$);

-- 5 soft deletes: a deleted review must not block writing a new one, but two live ones are still refused
select pg_temp.must_work('5  first review accepted',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses where slug = 'c'),(select id from users where email = 'ada@example.test'),(select id from enrollments limit 1),5)$$);
select pg_temp.must_fail('5  second live review for the same enrollment is refused',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses where slug = 'c'),(select id from users where email = 'ada@example.test'),(select id from enrollments limit 1),4)$$);
update reviews set deleted_at = now();
select pg_temp.must_work('5  after soft-deleting, a new review is accepted',
  $$insert into reviews (course_id,user_id,enrollment_id,rating) values ((select id from courses where slug = 'c'),(select id from users where email = 'ada@example.test'),(select id from enrollments limit 1),4)$$);

-- 4 timestamps
insert into categories (name, slug, created_at, updated_at) values ('Old', 'old', '2000-01-01', '2000-01-01');
update categories set name = 'Old2' where slug = 'old';
select pg_temp.expect('4  updated_at moves forward on update, created_at stays',
  (select updated_at > '2000-01-02' and created_at = '2000-01-01' from categories where slug = 'old'));

-- 13 audit log
select set_config('app.user_id', (select id::text from users where email = 'ada@example.test'), true);
update users set name = 'Ada Renamed' where email = 'ada@example.test';
select pg_temp.expect('13 rename recorded with who did it and which field',
  exists (select 1 from audit_logs where table_name = 'users' and action = 'UPDATE' and changed_fields = array['name']
          and actor_id = (select id from users where email = 'ada@example.test')));
update users set password = 'new-secret-hash' where email = 'ada@example.test';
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

-- Coursera-style structure -------------------------------------------------------------------------------
insert into organizations (name, slug) values ('Test University', 'test-university');
select pg_temp.must_fail('C  organization names are unique whatever the capitals',
  $$insert into organizations (name, slug) values ('TEST university', 'other')$$);
select pg_temp.expect('C  a new course automatically lists its creator as lead instructor',
  exists (select 1 from course_instructors where course_id = (select id from courses where slug = 'c')
          and user_id = (select instructor_id from courses where slug = 'c') and role = 'lead'));
select pg_temp.must_fail('C  the same instructor cannot be added to a course twice',
  $$insert into course_instructors (course_id, user_id) values ((select id from courses where slug = 'c'), (select id from users where email = 'ada@example.test'))$$);
select pg_temp.must_fail('C  skills are unique whatever the capitals',
  $$insert into skills (name, slug) values ('Python', 'python'), ('PYTHON', 'python-2')$$);
select pg_temp.must_fail('C  a session cannot end before it starts',
  $$insert into course_sessions (course_id, starts_at, ends_at) values ((select id from courses where slug = 'c'), '2027-02-01', '2027-01-01')$$);
select pg_temp.must_fail('C  a graded item cannot weigh more than 100 percent',
  $$insert into assessments (course_id, title, weight) values ((select id from courses where slug = 'c'), 'Heavy', 150)$$);
select pg_temp.must_fail('C  enrollment mode must be audit or verified', $$update enrollments set enrollment_mode = 'free'$$);
select pg_temp.must_work('C  discussion prompts are an allowed lesson type',
  $$insert into modules (course_id, title) values ((select id from courses where slug = 'c'), 'M'); insert into lessons (module_id, title, type) values ((select max(id) from modules), 'Discuss', 'discussion')$$);
select pg_temp.must_fail('C  an unknown lesson type is refused',
  $$insert into lessons (module_id, title, type) values ((select max(id) from modules), 'x', 'bogus')$$);
select pg_temp.must_fail('C  a saved course cannot be saved twice',
  $$insert into course_saves (user_id, course_id) values ((select id from users where email = 'ada@example.test'), (select id from courses where slug = 'c')), ((select id from users where email = 'ada@example.test'), (select id from courses where slug = 'c'))$$);
select pg_temp.must_fail('C  financial aid needs a stated reason',
  $$insert into financial_aid_applications (user_id, course_id, goals) values ((select id from users where email = 'ada@example.test'), (select id from courses where slug = 'c'), 'g')$$);

-- peer review: nobody grades their own work
insert into users (name, email, password, role_id) values ('Peer', 'peer@example.test', 'x', (select id from roles where name = 'student'));
insert into assessments (course_id, title, type) values ((select id from courses where slug = 'c'), 'Essay', 'peer_assignment');
insert into assessment_attempts (assessment_id, user_id, enrollment_id, attempt_number)
  values ((select max(id) from assessments), (select id from users where email = 'ada@example.test'), (select id from enrollments limit 1), 1);
select pg_temp.must_fail('C  a learner cannot peer-review their own submission',
  $$insert into peer_reviews (assessment_attempt_id, reviewer_id) values ((select max(id) from assessment_attempts), (select id from users where email = 'ada@example.test'))$$);
select pg_temp.must_work('C  another learner can review it',
  $$insert into peer_reviews (assessment_attempt_id, reviewer_id) values ((select max(id) from assessment_attempts), (select id from users where email = 'peer@example.test'))$$);

-- teams
insert into teams (name, slug, owner_id) values ('Acme', 'acme', (select id from users where email = 'ada@example.test'));
select pg_temp.must_fail('C  a team owner cannot be deleted while owning a team',
  $$delete from users where email = 'ada@example.test'$$);
insert into team_members (team_id, user_id) values ((select id from teams limit 1), (select id from users where email = 'peer@example.test'));
select pg_temp.must_fail('C  a person cannot join the same team twice',
  $$insert into team_members (team_id, user_id) values ((select id from teams limit 1), (select id from users where email = 'peer@example.test'))$$);
update team_members set deleted_at = now();
select pg_temp.must_work('C  after leaving, a person can rejoin',
  $$insert into team_members (team_id, user_id) values ((select id from teams limit 1), (select id from users where email = 'peer@example.test'))$$);

-- automatic counters
select pg_temp.expect('C  course enrollment counter counts the fixture enrollment',
  (select cached_enrollment_count from courses where slug = 'c') = 1);
insert into enrollments (user_id, course_id) values ((select id from users where email = 'peer@example.test'), (select id from courses where slug = 'c'));
select pg_temp.expect('C  counter goes up when someone enrolls',
  (select cached_enrollment_count from courses where slug = 'c') = 2);
update enrollments set deleted_at = now() where user_id = (select id from users where email = 'peer@example.test');
select pg_temp.expect('C  counter goes down when an enrollment is soft-deleted',
  (select cached_enrollment_count from courses where slug = 'c') = 1);
select pg_temp.expect('C  rating average and count follow the live review (rating 4)',
  (select cached_rating_avg = 4.00 and cached_rating_count = 1 from courses where slug = 'c'));
update courses set updated_at = '2001-01-01' where id = (select id from courses where slug = 'c');
select count(*) as audit_before from audit_logs where table_name = 'courses' \gset
insert into enrollments (user_id, course_id) values ((select id from users where email = 'peer@example.test'), (select id from courses where slug = 'c'));
select pg_temp.expect('C  counters do not change the course''s last-updated time',
  (select updated_at = '2001-01-01' from courses where slug = 'c'));
select pg_temp.expect('C  counters do not flood the audit log',
  (select count(*) from audit_logs where table_name = 'courses') = :audit_before);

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

-- ---------------------------------------------------------------------------------------------------
-- Student ID
-- ---------------------------------------------------------------------------------------------------
select pg_temp.expect('S  every user has a student ID like STU-000042',
  not exists (select 1 from users where student_number is null or student_number !~ '^STU-[0-9]{6,}$'));
select pg_temp.expect('S  a new user gets a student ID automatically',
  (select student_number from users where email = 'ada@example.test') = 'STU-' || lpad((select id::text from users where email = 'ada@example.test'), 6, '0'));
select pg_temp.must_fail('S  a student ID cannot be changed',
  $$update users set student_number = 'STU-999999' where email = 'ada@example.test'$$);
select pg_temp.must_fail('S  two users cannot share a student ID',
  $$insert into users (name, email, password, role_id, student_number) values ('Dup', 'dup-id@example.test', 'x', (select id from roles where name = 'student'), (select student_number from users where email = 'ada@example.test'))$$);


-- ---------------------------------------------------------------------------------------------------
-- Grading policy
-- ---------------------------------------------------------------------------------------------------
select pg_temp.expect('G  new courses start with the standard 80% pass mark and reassessment policy',
  (select column_default from information_schema.columns where table_name = 'courses' and column_name = 'passing_score') = '80'
  and (select column_default from information_schema.columns where table_name = 'courses' and column_name = 'conditional_pass_policy') like '%reassessment%');
select pg_temp.must_fail('G  an unknown conditional-pass policy is refused',
  $$update courses set conditional_pass_policy = 'maybe' where slug = 'c'$$);
insert into enrollments (user_id, course_id, status) select u.id, c.id, 'active' from users u, courses c where u.email = 'ada@example.test' and c.slug = 'c' on conflict do nothing;
insert into certificates (certificate_number, user_id, course_id, enrollment_id, student_name, course_title, issued_at, status) select 'CERT-GRADETEST01', e.user_id, e.course_id, e.id, 'Ada', 'C', now(), 'active' from enrollments e join users u on u.id = e.user_id join courses c on c.id = e.course_id where u.email = 'ada@example.test' and c.slug = 'c' limit 1;
select pg_temp.must_fail('G  a certificate grade above 100 is refused',
  $$update certificates set final_grade = 101 where certificate_number = 'CERT-GRADETEST01'$$);
select pg_temp.must_fail('G  an unknown grade band is refused',
  $$update certificates set grade_band = 'gold' where certificate_number = 'CERT-GRADETEST01'$$);

insert into completion_certificates (certificate_number, user_id, course_id, enrollment_id, student_name, course_title, raw_score, max_score, final_grade, grade_band, issued_at) select 'COMP-TEST00000001', e.user_id, e.course_id, e.id, 'Ada', 'C', 172, 200, 86, 'pass', now() from enrollments e join users u on u.id = e.user_id join courses c on c.id = e.course_id where u.email = 'ada@example.test' and c.slug = 'c' limit 1;
select pg_temp.must_fail('H  only one completion certificate per learner per course',
  $$insert into completion_certificates (certificate_number, user_id, course_id, enrollment_id, student_name, course_title, issued_at) select 'COMP-TEST00000002', user_id, course_id, enrollment_id, 'Ada', 'C', now() from completion_certificates where certificate_number = 'COMP-TEST00000001'$$);
select pg_temp.must_fail('H  raw score above the maximum is refused',
  $$update completion_certificates set raw_score = 201 where certificate_number = 'COMP-TEST00000001'$$);
select pg_temp.must_fail('H  unknown completion grade band is refused',
  $$update completion_certificates set grade_band = 'gold' where certificate_number = 'COMP-TEST00000001'$$);
select pg_temp.must_fail('H  a completion grade above 100 is refused',
  $$update completion_certificates set final_grade = 101 where certificate_number = 'COMP-TEST00000001'$$);

select outcome from results order by n;
select case when count(*) filter (where outcome like 'FAIL%') = 0 then 'ALL ' || count(*) || ' BEHAVIOUR CHECKS PASSED'
            else count(*) filter (where outcome like 'FAIL%') || ' FAILED' end as summary from results;
rollback;
