<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/** Sends one real test message. Delivery is only "working" once this succeeds AND the message arrives. */
class CheckMail extends Command
{
    protected $signature = 'mail:check {to : address that should receive the test message}';
    protected $description = 'Show the mail configuration and send a test message';

    public function handle(): int
    {
        $mailer = (string) config('mail.default');
        $this->line("Mailer: {$mailer}   From: " . config('mail.from.address') . '   Host: ' . (config("mail.mailers.$mailer.host") ?? '-'));
        if (in_array($mailer, ['log', 'array'], true)) {
            $this->error("MAIL_MAILER={$mailer}: messages are NOT delivered (they are only written to the log). Verification and password-reset emails cannot reach anyone.");
            return self::FAILURE;
        }
        if (str_ends_with((string) config('mail.from.address'), '@example.com')) {
            $this->error('MAIL_FROM_ADDRESS is still the example address. Set a sender on a domain you have verified with your provider.');
            return self::FAILURE;
        }
        try {
            Mail::raw('This is a test message from ' . config('app.name') . '. If you can read it, outgoing email works.', fn ($m) => $m->to($this->argument('to'))->subject(config('app.name') . ' mail test'));
        } catch (\Throwable $e) {
            $this->error('Sending failed: ' . $e->getMessage());
            return self::FAILURE;
        }
        $this->info('The provider accepted the message. Now check that it ARRIVED (inbox and spam) before telling anyone email works.');

        return self::SUCCESS;
    }
}
