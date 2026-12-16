<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Tells the database who is making the request, so the audit log (database triggers) can record
 * "user 42 changed this". Runs the request inside a transaction and sets app.user_id for that
 * transaction only (set_config(..., true)). It must NOT be a session-wide setting: with a connection
 * pool the same database session is reused by other people's requests, and a leftover value would
 * blame the wrong person.
 *
 * Side effect: every authenticated API request is atomic. If it throws, all of its writes roll back.
 * Only active on Postgres; other databases (e.g. the SQLite used in tests) skip it.
 */
class SetAuditActor
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user || DB::getDriverName() !== 'pgsql') {
            return $next($request);
        }

        return DB::transaction(function () use ($request, $next, $user) {
            DB::select("select set_config('app.user_id', ?, true)", [(string) $user->getKey()]);

            return $next($request);
        });
    }
}
