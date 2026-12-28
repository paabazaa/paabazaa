<?php

namespace App\Console\Commands;

use App\Models\UserProfile;
use App\Services\ProfilePhotos;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/** One-off: move photos uploaded before private storage existed off the public disk. Safe to run again. */
class MakePhotosPrivate extends Command
{
    protected $signature = 'photos:make-private {--dry-run}';
    protected $description = 'Move profile photos from the public disk to private storage, cleaning each file on the way';

    public function handle(): int
    {
        $moved = $missing = $rejected = 0;
        UserProfile::withTrashed()->whereNotNull('avatar')->orderBy('id')->each(function (UserProfile $p) use (&$moved, &$missing, &$rejected) {
            $path = $p->getRawOriginal('avatar');
            if (!Storage::disk('public')->exists($path)) {
                if (!Storage::disk('local')->exists($path)) {
                    $missing++;
                }
                return; // already private, or the file is gone
            }
            try {
                $clean = ProfilePhotos::reencode(Storage::disk('public')->get($path));
            } catch (\InvalidArgumentException $e) {
                $rejected++;
                $this->warn("Profile {$p->id}: {$e->getMessage()} (left in place, please review)");
                return;
            }
            if ($this->option('dry-run')) {
                $moved++;
                return;
            }
            $new = ProfilePhotos::DIR . '/' . bin2hex(random_bytes(20)) . '.jpg';
            Storage::disk('local')->put($new, $clean);
            $p->forceFill(['avatar' => $new])->saveQuietly();
            Storage::disk('public')->delete($path);
            $moved++;
        });
        $this->info("moved: $moved, file missing: $missing, could not be cleaned: $rejected" . ($this->option('dry-run') ? ' (dry run)' : ''));

        return $rejected ? self::FAILURE : self::SUCCESS;
    }
}
