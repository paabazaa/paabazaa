<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use App\Models\UserSubscription;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::call(function () {
    UserSubscription::whereIn('status', ['active', 'trialing'])
        ->whereNotNull('current_period_end')
        ->where('current_period_end', '<=', now())
        ->update(['status' => 'expired', 'cancel_at_period_end' => false]);
})->hourly()->name('expire-user-subscriptions')->withoutOverlapping();
