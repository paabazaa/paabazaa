<?php

namespace App\Console\Commands;

use App\Services\ProfilePhotos;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Daily retention job. Periods are written in docs/DATA-RETENTION.md. Learning and payment records are never touched. */
class PurgeExpiredPersonalData extends Command
{
    protected $signature = 'privacy:purge {--unverified-days=30}';
    protected $description = 'Delete expired sessions, tokens, reset links, contact messages and old audit rows; erase never-verified sign-ups';

    public function handle(): int
    {
        if (DB::getDriverName() !== 'pgsql') {
            $this->warn('Retention functions need PostgreSQL; nothing done.');
            return self::SUCCESS;
        }

        $counts = json_decode(DB::selectOne('select public.privacy_purge_expired() as r')->r, true);

        $erased = 0;
        foreach (DB::select('select public.privacy_unverified_users(?) as id', [(int) $this->option('unverified-days')]) as $row) {
            try {
                $photo = DB::transaction(fn () => DB::selectOne('select public.erase_user(?) as photo', [$row->id])->photo);
                ProfilePhotos::delete($photo);
                $erased++;
            } catch (\Throwable $e) {
                report($e);
            }
        }
        $counts['unverified_accounts_erased'] = $erased;

        $this->info('Purged: ' . json_encode($counts));

        return self::SUCCESS;
    }
}
