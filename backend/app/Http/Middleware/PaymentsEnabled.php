<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** While payments are switched off (config/platform.php) the checkout, subscription and coupon routes refuse. */
class PaymentsEnabled
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! config('platform.payments_enabled')) {
            return response()->json(['success' => false, 'message' => 'All courses are free. Payments are not available.'], 403);
        }

        return $next($request);
    }
}
