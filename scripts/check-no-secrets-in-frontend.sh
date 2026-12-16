#!/usr/bin/env bash
# Fails if anything secret could end up in the browser bundle. Anything in the frontend folder, or any
# variable starting NEXT_PUBLIC_, is readable by every visitor, so it must never hold a database admin key.
set -euo pipefail
cd "$(dirname "$0")/../frontend"

BAD=0
# 1. Names that mean "secret" must not be exposed as NEXT_PUBLIC_*
if grep -rEn "NEXT_PUBLIC_[A-Z0-9_]*(SERVICE_ROLE|SECRET|PASSWORD|PRIVATE|ADMIN|DB_|DATABASE|STRIPE_SK|PAYSTACK_SECRET)" \
     --include='*' --exclude-dir=node_modules --exclude-dir=.next . ; then BAD=1; fi
# 2. Supabase admin key / database credentials must not appear in frontend source at all
if grep -rEn "service_role|SUPABASE_SERVICE|sb_secret_|postgres(ql)?://[^ \"']+:[^ \"']+@" \
     --exclude-dir=node_modules --exclude-dir=.next . ; then BAD=1; fi
# 3. Real env files must not be committed
if git ls-files --error-unmatch .env .env.local .env.production >/dev/null 2>&1; then echo "an .env file is tracked by git"; BAD=1; fi
if [ -n "$(git ls-files ../backend/.env ../.env 2>/dev/null)" ]; then echo "a backend .env file is tracked by git"; BAD=1; fi

[ "$BAD" -eq 0 ] && echo "ok: no admin keys or database credentials in the frontend" || { echo "FOUND SECRETS IN THE FRONTEND (see above)" >&2; exit 1; }
