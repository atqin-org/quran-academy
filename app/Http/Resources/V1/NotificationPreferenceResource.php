<?php

namespace App\Http\Resources\V1;

use App\Models\NotificationPreference;
use App\Notifications\Registry;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A user's settings for one notification type (saved, or the defaults when never saved).
 *
 * @mixin NotificationPreference
 */
class NotificationPreferenceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $meta = Registry::get($this->type) ?? [];

        return [
            /**
             * @var 'class_over_capacity'|'session_attendance_pending'|'payment_overdue'|'personnel_invite_accepted'|'session_starting_soon'|'session_attendance_reminder'
             *
             * @example session_starting_soon
             */
            'type' => $this->type,
            /**
             * Arabic label for the settings screen.
             *
             * @example تنبيه قبل الحصص
             */
            'label' => (string) ($meta['label'] ?? $this->type),
            /** @example تنبيه قبل 30 دقيقة من بداية الحصة */
            'description' => (string) ($meta['description'] ?? ''),
            /** Whether an email channel exists for this type. Hide the email toggle when false. */
            'allow_email' => (bool) ($meta['allow_email'] ?? false),
            /** Whether a push channel exists for this type. */
            'allow_push' => (bool) ($meta['allow_push'] ?? false),
            /** Show it in the web / in-app notification list. Defaults to true. */
            'in_app' => (bool) $this->in_app,
            /** Also send an email (needs `in_app` and `allow_email`). Defaults to false. */
            'email' => (bool) $this->email,
            /** Push to the user's registered devices. Defaults to true. */
            'push' => (bool) $this->push,
        ];
    }
}
