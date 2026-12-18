<?php

namespace App\Http\Resources\V1;

use App\Notifications\Registry;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Notifications\DatabaseNotification;

/**
 * @mixin DatabaseNotification
 */
class NotificationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** @example 9d3f2a54-6f0e-4f63-9e0a-0d5f0c1b2a3c */
            'id' => $this->id,
            /**
             * @var 'class_over_capacity'|'session_attendance_pending'|'payment_overdue'|'personnel_invite_accepted'|'session_starting_soon'|'session_attendance_reminder'
             *
             * @example payment_overdue
             */
            'type' => $this->type,
            /**
             * What the notification is about. The keys depend on `type`.
             *
             * @var array<string, mixed>
             *
             * @example {"student_id":12,"student_name":"يوسف بلقاسم","sessions_credit":-2}
             */
            'data' => $this->data,
            /** False when it only clears once its cause is resolved, so it cannot be marked as read. */
            'dismissable' => (bool) ($this->dismissable ?? Registry::isDismissable($this->type)),
            /** @example null */
            'read_at' => $this->read_at?->format('Y-m-d\TH:i:s'),
            /**
             * Server local time, without offset.
             *
             * @example 2026-08-16T14:00:00
             */
            'created_at' => $this->created_at?->format('Y-m-d\TH:i:s'),
        ];
    }
}
