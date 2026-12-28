<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Safety net: issue any certificate that was missed (runs every hour).
Schedule::command('certificates:issue-eligible')->hourly()->withoutOverlapping();

// Unpaid payments that never finished give their coupon back.
Schedule::command('payments:release-stale')->hourly()->withoutOverlapping();

// Retention: expired sessions, tokens, reset links, old contact messages and audit rows; never-verified sign-ups.
Schedule::command('privacy:purge')->dailyAt('02:30')->withoutOverlapping();
