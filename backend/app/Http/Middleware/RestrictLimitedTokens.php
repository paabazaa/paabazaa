<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * A token that was handed out half-way through administrator sign-in (password right, code not yet entered)
 * may only be used for the two-step endpoints and for signing out. It opens nothing else.
 */
class RestrictLimitedTokens
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->user('sanctum')?->currentAccessToken();

        if ($token instanceof PersonalAccessToken && !$token->can('*')) {
            if (!$request->is('api/auth/mfa/*') && !$request->is('api/auth/logout')) {
                return response()->json(['success' => false, 'message' => 'Finish signing in first.', 'mfa_required' => true], 403);
            }
        }

        return $next($request);
    }
}
