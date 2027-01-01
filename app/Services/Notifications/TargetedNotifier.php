<?php

namespace App\Services\Notifications;

use App\Models\User;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Throwable;

abstract class TargetedNotifier
{
    /**
     * Database `type` string identifying notifications dispatched by this notifier.
     * Must match a key in App\Notifications\Registry.
     */
    abstract protected function notificationType(): string;

    /**
     * Users that should receive the notification (admins + personnel attached
     * to at least one club).
     *
     * @return Collection<int, User>
     */
    abstract protected function notifiables(): Collection;

    /**
     * Map of `target_key => $context` for everything that's currently in the
     * "active" state for this notification type. Each context should include
     * a `club_id` so that per-user visibility can be resolved.
     *
     * @return array<string, array<string, mixed>>
     */
    abstract protected function currentTargets(): array;

    /**
     * Build a fresh Notification instance for the given target context.
     *
     * @param  array<string, mixed>  $context
     */
    abstract protected function makeNotification(array $context): Notification;

    /**
     * Decide whether the given user should see the given target. Default rule:
     * admins see everything; non-admins see only targets whose `club_id` (and
     * `category_id`, when present) fall inside their club / category access.
     *
     * A context that has a `group_id` key is also checked against the groups a
     * user is limited to in that class: a group must be one of theirs, and no
     * group (`null`) is for users with the whole class, unless the context sets
     * `group_optional` (a program for the whole class, which they take part in).
     *
     * @param  array<string, mixed>  $context
     */
    protected function targetVisibleTo(User $user, array $context): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        $clubId = $context['club_id'] ?? null;
        if ($clubId === null) {
            return false;
        }

        $clubId = (int) $clubId;
        $categoryId = isset($context['category_id']) ? (int) $context['category_id'] : null;

        if (! array_key_exists('group_id', $context)) {
            return $user->canAccess($clubId, $categoryId);
        }

        if ($context['group_id'] === null && ($context['group_optional'] ?? false)) {
            return $user->canAccess($clubId, $categoryId);
        }

        return $user->canAccessGroup($clubId, $categoryId, $context['group_id'] === null ? null : (int) $context['group_id']);
    }

    /**
     * Reconcile notifications of this type against the current target state.
     *
     * - For each user, compute the per-user visible subset of currentTargets.
     * - A notification stands for its target until the target leaves that set
     *   (resolved or access removed). It is then marked read and stamped
     *   `resolved`, so the same target can be announced again if it comes back.
     * - Send a fresh notification for any visible target the user has no
     *   standing notification for. One the user already read still stands:
     *   reading an alert must not bring it back while its cause continues.
     * - A failed send (e.g. mail transport error) is logged and skipped so it
     *   cannot abort the remaining users/targets of the pass; the target stays
     *   unsent and is retried on the next sync.
     *
     * @return array{sent: int, resolved: int}
     */
    public function sync(): array
    {
        $type = $this->notificationType();
        $currentTargets = $this->currentTargets();
        $notifiables = $this->notifiables();

        $sent = 0;
        $resolved = 0;

        foreach ($notifiables as $notifiable) {
            $userTargets = array_filter(
                $currentTargets,
                fn (array $ctx) => $this->targetVisibleTo($notifiable, $ctx),
            );

            $standing = $notifiable->notifications()
                ->where('type', $type)
                ->where('data', 'not like', '%"resolved":true%')
                ->get()
                ->filter(fn ($notification) => isset($notification->data['target_key']) && ! ($notification->data['resolved'] ?? false))
                ->groupBy(fn ($notification) => (string) $notification->data['target_key']);

            foreach ($standing as $key => $notifications) {
                if (array_key_exists($key, $userTargets)) {
                    continue;
                }

                foreach ($notifications as $notification) {
                    if ($notification->read_at === null) {
                        $resolved++;
                    }

                    $notification->update([
                        'data' => [...$notification->data, 'resolved' => true],
                        'read_at' => $notification->read_at ?? now(),
                    ]);
                }
            }

            foreach ($userTargets as $key => $context) {
                if (! $standing->has((string) $key)) {
                    try {
                        NotificationFacade::send($notifiable, $this->makeNotification($context));
                        $sent++;
                    } catch (Throwable $exception) {
                        Log::error('Targeted notification send failed', [
                            'type' => $type,
                            'user_id' => $notifiable->id,
                            'target_key' => $key,
                            'exception' => $exception->getMessage(),
                        ]);
                    }
                }
            }
        }

        return ['sent' => $sent, 'resolved' => $resolved];
    }
}
