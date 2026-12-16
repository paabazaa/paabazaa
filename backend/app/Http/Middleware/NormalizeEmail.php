<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Emails are stored and compared in lower case, so "Ada@Example.com" and "ada@example.com" are one
 * account. The database enforces this too (unique index on lower(email)); doing it here means the
 * user gets a normal "email already taken" message instead of a database error, and can still log
 * in if they type their address with different capitals.
 */
class NormalizeEmail
{
    public function handle(Request $request, Closure $next): Response
    {
        if (is_string($request->input('email'))) {
            $request->merge(['email' => mb_strtolower(trim($request->input('email')))]);
        }

        return $next($request);
    }
}
