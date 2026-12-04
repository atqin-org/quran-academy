<?php

namespace App\Notifications\Sessions;

use App\Notifications\Registry;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class SessionStartingSoon extends Notification
{
    use Queueable;

    /**
     * @param  array{id:int, program_name:?string, club_id:?int, category_id:?int, session_date:string, start_time:string}  $context
     */
    public function __construct(public array $context) {}

    public function databaseType(object $notifiable): string
    {
        return Registry::SESSION_STARTING_SOON;
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return $notifiable->notificationChannelsFor(Registry::SESSION_STARTING_SOON);
    }

    /**
     * @return array{title:string, body:string, data:array<string, mixed>}
     */
    public function toExpoPush(object $notifiable): array
    {
        return [
            'title' => 'حصة قريبة',
            'body' => trim(($this->context['program_name'] ?? '').' — تبدأ على الساعة '.$this->context['start_time'], ' —'),
            'data' => [
                'type' => Registry::SESSION_STARTING_SOON,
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
            'target_key' => 'session_starting_soon:'.$this->context['id'],
        ]);
    }
}
