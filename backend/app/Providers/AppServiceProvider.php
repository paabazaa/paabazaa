<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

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
    }
}
