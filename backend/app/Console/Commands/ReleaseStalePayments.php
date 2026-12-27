<?php

namespace App\Console\Commands;

use App\Models\Coupon;
use App\Models\Payment;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Payments that were started but never finished give their coupon back. */
class ReleaseStalePayments extends Command
{
    protected $signature = 'payments:release-stale {--hours=2}';
    protected $description = 'Cancel unpaid payments older than N hours and release their coupons';

    public function handle(): int
    {
        $count = 0;
        Payment::where('status', 'pending')
            ->where('created_at', '<', now()->subHours((int) $this->option('hours')))
            ->orderBy('id')
            ->each(function (Payment $payment) use (&$count) {
                DB::transaction(function () use ($payment, &$count) {
                    $locked = Payment::whereKey($payment->id)->lockForUpdate()->first();
                    if ($locked && $locked->status === 'pending') {
                        $locked->update(['status' => 'cancelled', 'failure_reason' => 'expired']);
                        Coupon::release($locked->id);
                        $count++;
                    }
                });
            });
        $this->info("Released $count stale payment(s).");

        return self::SUCCESS;
    }
}
