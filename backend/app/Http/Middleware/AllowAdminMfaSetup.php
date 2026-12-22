<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AllowAdminMfaSetup
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $token = $user?->currentAccessToken();

        if (!$user || !$user->isAdmin() || !$token
            || (!in_array('mfa:setup', $token->abilities ?? [], true) && !in_array('admin:access', $token->abilities ?? [], true))) {
            return response()->json([
                'success' => false,
                'message' => 'A restricted administrator MFA setup token is required.',
            ], 403);
        }

        return $next($request);
    }
}
