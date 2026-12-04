<?php

namespace App\Notifications\Sessions;

use App\Notifications\Registry;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class SessionAttendanceReminder extends Notification
{
    use Queueable;

    /**
     * @param  array{id:int, program_name:?string, club_id:?int, category_id:?int, session_date:string, start_time:string}  $context
     */
    public function __construct(public array $context) {}

    public function databaseType(object $notifiable): string
    {
        return Registry::SESSION_ATTENDANCE_REMINDER;
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return $notifiable->notificationChannelsFor(Registry::SESSION_ATTENDANCE_REMINDER);
    }

    /**
     * @return array{title:string, body:string, data:array<string, mixed>}
     */
    public function toExpoPush(object $notifiable): array
    {
        return [
            'title' => 'تذكير تسجيل الحضور',
            'body' => trim(($this->context['program_name'] ?? '').' — بدأت الحصة، سجّل الحضور', ' —'),
            'data' => [
                'type' => Registry::SESSION_ATTENDANCE_REMINDER,
                'session_id' => $this->context['id'],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return array_merge($this->context, [
            'target_key' => 'session_attendance_reminder:'.$this->context['id'],
        ]);
    }
}
