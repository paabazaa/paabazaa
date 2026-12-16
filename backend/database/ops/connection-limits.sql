-- Connection limits for the role the Laravel API logs in as. Run ONCE per environment, as an admin,
-- after replacing app_user with the real role name. Never apply it to the role you run migrations
-- or backups with, or a busy site can lock you out of your own database.
--
-- How to size it: every web worker holds one connection. Total = workers per server x servers.
-- Keep the limit BELOW your database's max_connections minus ~10 (reserved for you and Supabase).
-- With a transaction-mode pooler in front (Supabase port 6543) the pooler multiplexes requests and
-- this limit only needs to cover the pooler's own pool size.
alter role app_user connection limit 20;

-- A request stuck for more than 30 s is a bug, not work worth waiting for.
alter role app_user set statement_timeout = '30s';
-- A connection that opened a transaction and went quiet holds locks. Cut it after 60 s.
alter role app_user set idle_in_transaction_session_timeout = '60s';
-- Waiting for a lock for more than 10 s means something is wrong; fail fast.
alter role app_user set lock_timeout = '10s';
