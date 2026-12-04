<?php

namespace App\Notifications\Personnel;

use App\Notifications\Registry;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PersonnelInviteAccepted extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * @param  array<string, mixed>  $context
     */
    public function __construct(public array $context) {}

    public function databaseType(object $notifiable): string
    {
        return Registry::PERSONNEL_INVITE_ACCEPTED;
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return $notifiable->notificationChannelsFor(Registry::PERSONNEL_INVITE_ACCEPTED);
    }

    /**
     * @return array{title:string, body:string, data:array<string, mixed>}
     */
    public function toExpoPush(object $notifiable): array
    {
        return [
            'title' => 'قَبِل المستخدم الدعوة',
            'body' => ($this->context['personnel_name'] ?? '').' قام بتفعيل حسابه.',
            'data' => [
                'type' => Registry::PERSONNEL_INVITE_ACCEPTED,
                'personnel_id' => $this->context['personnel_id'] ?? null,
            ],
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('قَبِل المستخدم الدعوة')
            ->line(($this->context['personnel_name'] ?? '').' قام بتفعيل حسابه.')
            ->action('عرض الموظفين', url(route('personnels.index')));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return array_merge($this->context, [
            'target_key' => 'personnel_invite_accepted:'.($this->context['personnel_id'] ?? ''),
        ]);
    }
}
