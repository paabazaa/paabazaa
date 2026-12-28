<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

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
        // Live database safety: migrate:fresh, db:wipe, migrate:reset and migrate:rollback refuse to
        // run when APP_ENV=production, so a mistyped command on the live server cannot erase it.
        \Illuminate\Support\Facades\DB::prohibitDestructiveCommands($this->app->isProduction());

        // Passwords: at least 8 characters with letters and numbers; known-breached passwords are refused in production.
        Password::defaults(fn () => $this->app->isProduction()
            ? Password::min(8)->letters()->numbers()->uncompromised()
            : Password::min(8)->letters()->numbers());

        \Illuminate\Auth\Notifications\ResetPassword::createUrlUsing(fn ($user, string $token) =>
            rtrim((string) config('app.frontend_url'), '/') . '/reset-password?token=' . $token . '&email=' . urlencode($user->getEmailForPasswordReset()));

        $this->configureRateLimiting();
    }

    /** Brute-force and abuse limits. Keyed by account AND address, so neither a botnet nor one noisy address gets through. */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('login', fn (Request $r) => [
            Limit::perMinute(5)->by('login:' . strtolower((string) $r->input('email')) . '|' . $r->ip()),
            Limit::perMinute(10)->by('login-ip:' . $r->ip()),
            Limit::perHour(30)->by('login-account:' . strtolower((string) $r->input('email'))),
        ]);
        RateLimiter::for('register', fn (Request $r) => [Limit::perHour(10)->by('register:' . $r->ip())]);
        RateLimiter::for('password-reset', fn (Request $r) => [
            Limit::perMinute(3)->by('pwreset:' . $r->ip()),
            Limit::perHour(6)->by('pwreset-account:' . strtolower((string) $r->input('email'))),
        ]);
        RateLimiter::for('verify-email', fn (Request $r) => [Limit::perMinute(6)->by('verify:' . ($r->user()?->id ?? $r->ip()))]);
        RateLimiter::for('account', fn (Request $r) => [Limit::perHour(5)->by('account:' . ($r->user()?->id ?? $r->ip()))]);
        RateLimiter::for('mfa', fn (Request $r) => [Limit::perMinute(5)->by('mfa:' . ($r->user()?->id ?? $r->ip()))]);
        RateLimiter::for('ai', fn (Request $r) => [
            Limit::perMinute(10)->by('ai:' . ($r->user()?->id ?? $r->ip())),
            Limit::perDay(200)->by('ai-day:' . ($r->user()?->id ?? $r->ip())),
        ]);
        RateLimiter::for('webhook', fn (Request $r) => [Limit::perMinute(120)->by('webhook:' . $r->ip())]);
    }
}
