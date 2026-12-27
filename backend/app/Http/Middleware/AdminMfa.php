<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Administrator pages need a token that was issued AFTER the authenticator-app code was checked.
 * Tokens from before this change, or from a password-only sign-in, are refused.
 */
class AdminMfa
{
    public const TOKEN_NAME = 'admin-mfa';

    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->user()?->currentAccessToken();

        $ok = $token instanceof PersonalAccessToken && $token->name === self::TOKEN_NAME && $token->can('*');
        if (!$ok) {
            return response()->json([
                'success' => false,
                'message' => 'Two-step verification is required for administrator access. Please sign in again.',
                'mfa_required' => true,
            ], 403);
        }

        return $next($request);
    }
}
