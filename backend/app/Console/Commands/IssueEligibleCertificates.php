<?php

namespace App\Console\Commands;

use App\Models\Enrollment;
use Illuminate\Console\Command;

/**
 * Safety net: finds learners who meet every requirement but have no certificate yet (for example an
 * instructor graded an assignment later, or a certificate failed to issue) and issues it.
 */
class IssueEligibleCertificates extends Command
{
    protected $signature = 'certificates:issue-eligible {--dry-run : Only list who would get a certificate}';

    protected $description = 'Issue certificates to every learner who has met the completion and assessment requirements';

    public function handle(): int
    {
        $issued = 0;

        Enrollment::query()
            ->whereIn('status', ['active', 'completed'])
            ->whereHas('course', fn ($q) => $q->where('has_certificate', true))
            ->whereDoesntHave('user.certificates', fn ($q) => $q->whereColumn('certificates.course_id', 'enrollments.course_id'))
            ->with(['course', 'user'])
            ->chunkById(200, function ($enrollments) use (&$issued) {
                foreach ($enrollments as $enrollment) {
                    if (!$enrollment->requirementsMet()) {
                        continue;
                    }
                    $this->line("Eligible: enrollment #{$enrollment->id} (user {$enrollment->user_id}, course {$enrollment->course_id})");
                    if ($this->option('dry-run')) {
                        $issued++;
                        continue;
                    }
                    $enrollment->completeIfEligible();
                    $enrollment->refresh();
                    if ($enrollment->status === 'completed') {
                        $issued++;
                    }
                }
            });

        $this->info(($this->option('dry-run') ? 'Would issue: ' : 'Issued: ') . $issued);

        return self::SUCCESS;
    }
}
