<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireAdminMfa
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->isAdmin()) {
            $token = $user->currentAccessToken();
            if (!$user->admin_mfa_enabled || !$token || !in_array('admin:access', $token->abilities ?? [], true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Administrator MFA verification is required.',
                    'requires_mfa' => true,
                ], 403);
            }
        }

        return $next($request);
    }
}
