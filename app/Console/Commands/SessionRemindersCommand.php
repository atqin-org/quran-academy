<?php

namespace App\Console\Commands;

use App\Services\Notifications\SessionReminderNotifier;
use Illuminate\Console\Command;

class SessionRemindersCommand extends Command
{
    protected $signature = 'notifications:session-reminders';

    protected $description = 'Send "session starting soon" and "record attendance" reminders for today\'s sessions.';

    public function handle(SessionReminderNotifier $notifier): int
    {
        $result = $notifier->sendDue();

        $this->info("starting_soon: {$result['starting_soon']}, attendance_reminder: {$result['attendance_reminder']}");

        return self::SUCCESS;
    }
}
