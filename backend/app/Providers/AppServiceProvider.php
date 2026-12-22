<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\RateLimiter;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('ai', function (Request $request) {
            $key = $request->user()?->getAuthIdentifier() ?? $request->ip();

            return [
                Limit::perMinute(10)->by('ai-minute:' . $key),
                Limit::perDay(100)->by('ai-day:' . $key),
            ];
        });

        RateLimiter::for('avatar-upload', function (Request $request) {
            return Limit::perHour(10)->by($request->user()?->getAuthIdentifier() ?? $request->ip());
        });

        RateLimiter::for('video-upload', function (Request $request) {
            return Limit::perHour(3)->by($request->user()?->getAuthIdentifier() ?? $request->ip());
        });

        RateLimiter::for('payment-checkout', function (Request $request) {
            return Limit::perHour(10)->by($request->user()?->getAuthIdentifier() ?? $request->ip());
        });

        RateLimiter::for('coupon-validation', function (Request $request) {
            return Limit::perMinute(30)->by($request->user()?->getAuthIdentifier() ?? $request->ip());
        });
    }
}
