<?php

namespace App\Services\Notifications;

use App\Models\ProgramSession;
use App\Models\User;
use App\Notifications\Registry;
use App\Notifications\Sessions\SessionAttendanceReminder;
use App\Notifications\Sessions\SessionStartingSoon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Throwable;

/**
 * Time-based session reminders, meant to run every few minutes:
 * - "starting soon" for scheduled sessions starting within the next 30 minutes;
 * - "record attendance" for sessions that started up to 30 minutes ago with no attendance yet.
 *
 * Each (user, session, type) is sent once: an existing notification row with the
 * same target_key, read or not, suppresses a resend.
 */
class SessionReminderNotifier
{
    public const LEAD_MINUTES = 30;

    public const ATTENDANCE_GRACE_MINUTES = 30;

    /**
     * @return array{starting_soon:int, attendance_reminder:int}
     */
    public function sendDue(?CarbonInterface $now = null): array
    {
        $now ??= now();
        $sent = ['starting_soon' => 0, 'attendance_reminder' => 0];

        $sessions = ProgramSession::query()
            ->whereDate('session_date', $now->toDateString())
            ->where('status', 'scheduled')
            ->whereNotNull('start_time')
            ->with('program:id,name,club_id,category_id')
            ->withCount('attendances')
            ->get();

        if ($sessions->isEmpty()) {
            return $sent;
        }

        $users = $this->notifiables();

        foreach ($sessions as $session) {
            $startsAt = $session->session_date->copy()->setTimeFrom($session->start_time);
            $context = $this->context($session);

            if ($startsAt->gt($now) && $startsAt->lte($now->copy()->addMinutes(self::LEAD_MINUTES))) {
                $sent['starting_soon'] += $this->notify(
                    $users,
                    $session,
                    Registry::SESSION_STARTING_SOON,
                    'session_starting_soon:'.$session->id,
                    new SessionStartingSoon($context),
                );
            } elseif (
                $session->attendances_count === 0
                && $startsAt->lte($now)
                && $startsAt->gte($now->copy()->subMinutes(self::ATTENDANCE_GRACE_MINUTES))
            ) {
                $sent['attendance_reminder'] += $this->notify(
                    $users,
                    $session,
                    Registry::SESSION_ATTENDANCE_REMINDER,
                    'session_attendance_reminder:'.$session->id,
                    new SessionAttendanceReminder($context),
                );
            }
        }

        return $sent;
    }

    /**
     * @param  Collection<int, User>  $users
     */
    private function notify(Collection $users, ProgramSession $session, string $type, string $targetKey, Notification $notification): int
    {
        $program = $session->program;
        $count = 0;

        foreach ($users as $user) {
            if (! ($program ? $user->canViewProgram($program) : $user->isAdmin())) {
                continue;
            }

            $alreadySent = $user->notifications()
                ->where('type', $type)
                ->where('data->target_key', $targetKey)
                ->exists();

            if ($alreadySent) {
                continue;
            }

            try {
                NotificationFacade::send($user, $notification);
                $count++;
            } catch (Throwable $exception) {
                Log::error('Session reminder send failed', [
                    'type' => $type,
                    'user_id' => $user->id,
                    'session_id' => $session->id,
                    'exception' => $exception->getMessage(),
                ]);
            }
        }

        return $count;
    }

    /**
     * @return Collection<int, User>
     */
    private function notifiables(): Collection
    {
        return User::query()
            ->where(fn ($query) => $query->where('role', 'admin')->orWhereHas('clubs'))
            ->get();
    }

    /**
     * @return array{id:int, program_name:?string, club_id:?int, category_id:?int, session_date:string, start_time:string}
     */
    private function context(ProgramSession $session): array
    {
        return [
            'id' => $session->id,
            'program_name' => $session->program?->name,
            'club_id' => $session->program?->club_id,
            'category_id' => $session->program?->category_id,
            'session_date' => $session->session_date->toDateString(),
            'start_time' => $session->start_time->format('H:i'),
        ];
    }
}
