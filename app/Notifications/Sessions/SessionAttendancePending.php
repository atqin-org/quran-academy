<?php

namespace App\Notifications\Sessions;

use App\Notifications\Registry;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class SessionAttendancePending extends Notification
{
    use Queueable;

    /**
     * @param  array<string, mixed>  $context
     */
    public function __construct(public array $context) {}

    public function databaseType(object $notifiable): string
    {
        return Registry::SESSION_ATTENDANCE_PENDING;
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return $notifiable->notificationChannelsFor(Registry::SESSION_ATTENDANCE_PENDING);
    }

    /**
     * @return array{title:string, body:string, data:array<string, mixed>}
     */
    public function toExpoPush(object $notifiable): array
    {
        return [
            'title' => 'حضور غير مسجّل',
            'body' => trim(($this->context['program_name'] ?? '').' — '.($this->context['session_date'] ?? ''), ' —'),
            'data' => [
                'type' => Registry::SESSION_ATTENDANCE_PENDING,
                'session_id' => $this->context['id'] ?? null,
            ],
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('حضور غير مسجّل')
            ->view('emails.session-attendance-pending', [
                'programName' => $this->context['program_name'] ?? '',
                'clubName' => $this->context['club_name'] ?? '',
                'categoryName' => $this->context['category_name'] ?? '',
                'sessionDate' => $this->context['session_date'] ?? '',
                'startTime' => $this->context['start_time'] ?? '',
                'manageUrl' => $this->context['manage_url'],
                'appName' => config('app.name'),
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return array_merge($this->context, [
            'target_key' => 'session_attendance:'.$this->context['id'],
        ]);
    }
}
