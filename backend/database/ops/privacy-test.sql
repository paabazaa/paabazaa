-- Proves account erasure and retention purge really work. Transaction + rollback; DEV/scratch databases only:
--   psql "$DEV_DATABASE_URL" -v ON_ERROR_STOP=1 -At -f database/ops/privacy-test.sql
begin;
create temp table results (n serial, outcome text);
create function pg_temp.expect(label text, cond boolean) returns void language plpgsql as $f$
begin insert into results(outcome) values (case when coalesce(cond, false) then 'PASS  ' else 'FAIL  ' end || label); end $f$;

insert into users (name, email, password, role_id, email_verified_at) values
  ('Ama Mensah', 'ama@example.test', 'secret-hash', (select id from roles where name = 'student'), now()),
  ('Kofi Admin', 'kofi@example.test', 'secret-hash', (select id from roles where name = 'admin'), now()),
  ('Old Unverified', 'old@example.test', 'secret-hash', (select id from roles where name = 'student'), null),
  ('New Unverified', 'new@example.test', 'secret-hash', (select id from roles where name = 'student'), null),
  ('Other Person', 'other@example.test', 'secret-hash', (select id from roles where name = 'student'), now());
update users set created_at = now() - interval '45 days' where email = 'old@example.test';
insert into user_profiles (user_id, avatar, headline, bio, location, date_of_birth, website, guardian_email, guardian_consent_at)
  select id, 'profile-photos/ama.jpg', 'Learner', 'About me', 'Accra', '2001-02-03', 'https://ama.example.test', 'parent@example.test', now()
  from users where email = 'ama@example.test';
insert into categories (name, slug) values ('Cat', 'cat');
insert into courses (title, slug, short_description, description, instructor_id, category_id)
  values ('C', 'c', 's', 'd', (select id from users where email = 'kofi@example.test'), (select id from categories where slug = 'cat'));
insert into enrollments (user_id, course_id) values ((select id from users where email = 'ama@example.test'), (select id from courses where slug = 'c'));
insert into reviews (course_id, user_id, enrollment_id, rating, content)
  values ((select id from courses where slug = 'c'), (select id from users where email = 'ama@example.test'), (select id from enrollments limit 1), 5, 'Great course');
insert into notifications (user_id, type, data) select id, 'x', '{}' from users where email = 'ama@example.test';
insert into personal_access_tokens (tokenable_type, tokenable_id, name, token)
  select 'App\Models\User', id, 't', 'tok-ama' from users where email = 'ama@example.test';
insert into personal_access_tokens (tokenable_type, tokenable_id, name, token)
  select 'App\Models\User', id, 't', 'tok-other' from users where email = 'other@example.test';
insert into sessions (id, user_id, ip_address, payload, last_activity) select 's-ama', id, '1.2.3.4', 'x', extract(epoch from now())::int from users where email = 'ama@example.test';
insert into contact_messages (name, email, message, ip_address) values ('Ama', 'ama@example.test', 'Hello, please help me with login', '1.2.3.4');
insert into contact_messages (name, email, message, ip_address) values ('Other', 'other@example.test', 'Hello, a different person here', '5.6.7.8');
update users set name = 'Ama M.' where email = 'ama@example.test';   -- makes an audit row holding the real name

select pg_temp.expect('audit log never stores a user''s name or email (the rename above was logged by field name only)',
  exists (select 1 from audit_logs where table_name = 'users' and 'name' = any(changed_fields))
  and not exists (select 1 from audit_logs where table_name = 'users' and (old_data ? 'name' or new_data ? 'name' or old_data ? 'email' or new_data ? 'email')));

-- erase
select pg_temp.expect('erase_user returns the photo path to delete', public.erase_user((select id from users where email = 'ama@example.test')) = 'profile-photos/ama.jpg');
select pg_temp.expect('name and email are anonymised',
  (select name = 'Deleted user' and email like 'deleted-%@deleted.invalid' and not is_active and password like '$2y$%' from users where id = (select user_id from enrollments limit 1)));
select pg_temp.expect('profile personal fields are gone',
  (select avatar is null and bio is null and location is null and date_of_birth is null and website is null and guardian_email is null and headline is null
   from user_profiles where user_id = (select user_id from enrollments limit 1)));
select pg_temp.expect('tokens, sessions, notifications of that user are gone',
  not exists (select 1 from personal_access_tokens where token = 'tok-ama') and not exists (select 1 from sessions where id = 's-ama')
  and not exists (select 1 from notifications where user_id = (select user_id from enrollments limit 1)));
select pg_temp.expect('their contact messages are gone', not exists (select 1 from contact_messages where email = 'ama@example.test'));
select pg_temp.expect('other people''s data is untouched',
  exists (select 1 from personal_access_tokens where token = 'tok-other') and exists (select 1 from contact_messages where email = 'other@example.test')
  and (select name = 'Other Person' from users where email = 'other@example.test'));
select pg_temp.expect('enrolment and review stay (anonymised), so grades and ratings are not lost',
  exists (select 1 from enrollments) and exists (select 1 from reviews where content = 'Great course'));
select pg_temp.expect('audit log no longer holds the real name or email',
  not exists (select 1 from audit_logs where old_data::text ilike '%ama@example.test%' or new_data::text ilike '%ama@example.test%' or old_data::text like '%Ama M.%' or new_data::text like '%Ama M.%' or old_data::text like '%Ama Mensah%' or new_data::text like '%Ama Mensah%'));
select pg_temp.expect('the email address is free to register again', (select count(*) from users where email = 'ama@example.test') = 0);

-- refusals
do $t$ begin
  begin perform public.erase_user((select id from users where email = 'kofi@example.test')); insert into results(outcome) values ('FAIL  administrator was erased');
  exception when sqlstate '42501' then insert into results(outcome) values ('PASS  administrator accounts are refused'); end;
  begin perform public.erase_user((select user_id from enrollments limit 1)); insert into results(outcome) values ('FAIL  erasing twice was accepted');
  exception when sqlstate 'P0002' then insert into results(outcome) values ('PASS  erasing an already erased account is refused'); end;
  begin perform public.erase_user(99999999); insert into results(outcome) values ('FAIL  unknown user accepted');
  exception when sqlstate 'P0002' then insert into results(outcome) values ('PASS  unknown user is refused'); end;
end $t$;

-- audit log: recent rows stay append-only, rows older than 24 months can be purged
do $t$ declare v_id bigint; begin
  begin delete from audit_logs where id = (select max(id) from audit_logs); insert into results(outcome) values ('FAIL  a recent audit row was deleted');
  exception when others then insert into results(outcome) values ('PASS  recent audit rows cannot be deleted'); end;
  begin update audit_logs set action = 'X'; insert into results(outcome) values ('FAIL  audit rows can be edited');
  exception when others then insert into results(outcome) values ('PASS  audit rows cannot be edited'); end;
end $t$;
insert into audit_logs (table_name, record_id, action, created_at) values ('users', '1', 'UPDATE', now() - interval '25 months');

-- retention
insert into sessions (id, user_id, payload, last_activity) values ('s-old', null, 'x', extract(epoch from now() - interval '40 days')::int), ('s-new', null, 'x', extract(epoch from now())::int);
insert into personal_access_tokens (tokenable_type, tokenable_id, name, token, expires_at) values
  ('App\Models\User', 1, 'e', 'tok-expired', now() - interval '10 days'), ('App\Models\User', 1, 'e', 'tok-fresh', now() + interval '1 day'), ('App\Models\User', 1, 'e', 'tok-recent-expired', now() - interval '1 day');
insert into password_reset_tokens (email, token, created_at) values ('a@example.test', 'old', now() - interval '3 days'), ('b@example.test', 'new', now());
insert into contact_messages (name, email, message, created_at) values ('Old', 'o@example.test', 'a message from long ago', now() - interval '13 months');
select public.privacy_purge_expired();
select pg_temp.expect('old session removed, recent kept', not exists (select 1 from sessions where id = 's-old') and exists (select 1 from sessions where id = 's-new'));
select pg_temp.expect('long-expired token removed, valid and just-expired kept',
  not exists (select 1 from personal_access_tokens where token = 'tok-expired') and exists (select 1 from personal_access_tokens where token in ('tok-fresh', 'tok-recent-expired') having count(*) = 2));
select pg_temp.expect('old password reset removed, new kept', not exists (select 1 from password_reset_tokens where token = 'old') and exists (select 1 from password_reset_tokens where token = 'new'));
select pg_temp.expect('contact message older than 12 months removed, recent kept',
  not exists (select 1 from contact_messages where email = 'o@example.test') and exists (select 1 from contact_messages where email = 'other@example.test'));
select pg_temp.expect('audit row older than 24 months removed, newer ones kept', not exists (select 1 from audit_logs where created_at < now() - interval '24 months') and exists (select 1 from audit_logs));
select pg_temp.expect('learning records are never touched by the purge', exists (select 1 from enrollments) and exists (select 1 from reviews));
select pg_temp.expect('unverified sign-up older than 30 days is listed, newer and verified are not',
  (select array_agg(email::text order by email) from users where id in (select public.privacy_unverified_users(30))) = array['old@example.test']);

select outcome from results order by n;
select case when count(*) filter (where outcome like 'FAIL%') = 0 then 'ALL ' || count(*) || ' PRIVACY CHECKS PASSED' else count(*) filter (where outcome like 'FAIL%') || ' PRIVACY CHECKS FAILED' end from results;
rollback;
