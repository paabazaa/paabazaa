#!/usr/bin/env bash
# Proves, on a real Postgres, that one coupon cannot be redeemed more often than allowed
# even when many requests arrive at the same moment. Run ONLY on a dev or scratch database.
#   PGHOST=... PGUSER=... PGPASSWORD=... ./coupon-concurrency-test.sh <database>
set -euo pipefail
DB="${1:?usage: coupon-concurrency-test.sh <database>}"
Q="psql -X -At -v ON_ERROR_STOP=1 ${PGHOST:+-h $PGHOST} ${PGUSER:+-U $PGUSER} -d $DB"
fail=0
check() { if [ "$2" = "$3" ]; then echo "PASS  $1 (got $2)"; else echo "FAIL  $1 (expected $3, got $2)"; fail=1; fi; }

$Q -c "delete from coupon_usages where coupon_id in (select id from coupons where code like 'CONC-%'); delete from coupons where code like 'CONC-%'; delete from users where email like 'conc%@example.test';" >/dev/null
$Q -c "insert into users (name,email,password,role_id,created_at,updated_at) select 'conc '||g, 'conc'||g||'@example.test', 'x', (select id from roles where name='student'), now(), now() from generate_series(1,30) g;" >/dev/null
$Q -c "insert into coupons (code,name,discount_type,discount_value,applies_to,usage_limit,usage_limit_per_user,used_count,is_active,created_at,updated_at) values ('CONC-TOTAL','t','percentage',10,'all',3,1,0,true,now(),now()), ('CONC-USER','u','percentage',10,'all',100,1,0,true,now(),now());" >/dev/null
TOTAL=$($Q -c "select id from coupons where code='CONC-TOTAL'"); USER_C=$($Q -c "select id from coupons where code='CONC-USER'")

# 1. 30 different users race for a coupon with a total limit of 3
for u in $($Q -c "select id from users where email like 'conc%@example.test' order by id"); do
  ( $Q -c "begin; insert into coupon_usages (coupon_id,user_id,created_at,updated_at) values ($TOTAL,$u,now(),now()); select pg_sleep(0.2); commit;" >/dev/null 2>&1 || true ) &
done; wait
check "30 parallel users, total limit 3 -> exactly 3 redeemed" "$($Q -c "select count(*) from coupon_usages where coupon_id=$TOTAL")" 3

# 2. one user fires 15 parallel requests with a per-user limit of 1
U1=$($Q -c "select id from users where email='conc1@example.test'")
for i in $(seq 1 15); do
  ( $Q -c "begin; insert into coupon_usages (coupon_id,user_id,created_at,updated_at) values ($USER_C,$U1,now(),now()); select pg_sleep(0.2); commit;" >/dev/null 2>&1 || true ) &
done; wait
check "1 user, 15 parallel requests, per-user limit 1 -> exactly 1 redeemed" "$($Q -c "select count(*) from coupon_usages where coupon_id=$USER_C and user_id=$U1")" 1

# 3. values the database must refuse
refuse() { if $Q -c "$2" >/dev/null 2>&1; then echo "FAIL  $1 was accepted"; fail=1; else echo "PASS  $1 refused"; fi; }
refuse "percentage coupon above 100%" "insert into coupons (code,name,discount_type,discount_value,applies_to,created_at,updated_at) values ('CONC-BAD','b','percentage',150,'all',now(),now())"
refuse "negative used_count" "update coupons set used_count = -1 where id=$USER_C"
refuse "completed payment without provider transaction id" "insert into payments (payment_reference,user_id,type,amount,currency,gateway,status,created_at,updated_at) values ('CONC-PAY',$U1,'course_purchase',10,'USD','stripe','completed',now(),now())"

$Q -c "delete from coupon_usages where coupon_id in ($TOTAL,$USER_C); delete from coupons where code like 'CONC-%'; delete from users where email like 'conc%@example.test';" >/dev/null
[ $fail -eq 0 ] && echo "ALL COUPON CONCURRENCY CHECKS PASSED" || { echo "SOME CHECKS FAILED"; exit 1; }
