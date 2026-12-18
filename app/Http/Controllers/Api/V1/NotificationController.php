<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ListNotificationsRequest;
use App\Http\Resources\V1\NotificationResource;
use App\Notifications\Registry;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Notifications\DatabaseNotification;

#[Group('Notifications')]
class NotificationController extends Controller
{
    /**
     * List notifications.
     *
     * The user's in-app notifications, newest first. `meta.unread_count` is the number for the bell.
     */
    public function index(ListNotificationsRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $notifications = $user->notifications()
            ->when($request->validated('filter') === 'unread', fn ($query) => $query->whereNull('read_at'))
            ->latest()
            ->paginate($request->integer('per_page', 20));

        $dismissable = Registry::dismissableMap();
        $notifications->getCollection()->each(
            fn (DatabaseNotification $item) => $item->setAttribute('dismissable', $dismissable[$item->type] ?? true)
        );

        return NotificationResource::collection($notifications)->additional([
            'meta' => [
                /** @example 4 */
                'unread_count' => $user->unreadNotifications()->count(),
                /** @example 2026-08-16T14:00:00 */
                'server_time' => now()->format('Y-m-d\TH:i:s'),
            ],
        ]);
    }

    /**
     * Mark a notification as read.
     *
     * Refused with 422 when it is not `dismissable`: those clear on their own once the cause is resolved.
     */
    public function markRead(Request $request, string $notification): JsonResponse
    {
        $item = $request->user()->notifications()->findOrFail($notification);

        abort_unless(Registry::isDismissable($item->type), 422, 'يختفي هذا التنبيه تلقائيًا عند معالجة سببه');

        $item->markAsRead();

        // Wrapped by hand: the resource has a `data` field of its own, which turns automatic wrapping off.
        return response()->json(['data' => new NotificationResource($item)]);
    }

    /**
     * Mark all as read.
     *
     * Notifications that are not `dismissable` stay unread.
     */
    public function markAllRead(Request $request): JsonResponse
    {
        $nonDismissable = collect(Registry::dismissableMap())->reject(fn (bool $dismissable): bool => $dismissable)->keys();

        $request->user()->unreadNotifications()->whereNotIn('type', $nonDismissable)->update(['read_at' => now()]);

        return response()->json([
            'data' => [
                /**
                 * How many are still unread.
                 *
                 * @example 2
                 */
                'unread_count' => $request->user()->unreadNotifications()->count(),
            ],
        ]);
    }
}
