<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\DestroyPushTokenRequest;
use App\Http\Requests\Api\V1\StorePushTokenRequest;
use App\Http\Requests\Api\V1\UpdateNotificationPreferencesRequest;
use App\Http\Resources\V1\NotificationPreferenceResource;
use App\Models\DevicePushToken;
use App\Models\NotificationPreference;
use App\Models\User;
use App\Notifications\Registry;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response as HttpResponse;
use Laravel\Sanctum\PersonalAccessToken;

#[Group('Notifications', <<<'MD'
Push registration and per-type notification settings. Pushes are sent through the Expo push service.

Every push carries `data.type` (one of the preference `type`s) plus the id the app needs to open the right screen,
and `data.account`: the `client_ref` the app gave when it registered the device. Pushes use the Android channel `default`.

Unless the deployment's admin turned detail on, a push's title is the kind of alert and its body the club's name;
the app reads the details from the server.

| `data.type` | Extra `data` | Sent when |
| --- | --- | --- |
| `session_starting_soon` | `session_id` | A scheduled session starts within 30 minutes. |
| `session_attendance_reminder` | `session_id` | A session started up to 30 minutes ago and has no attendance yet. |
| `session_attendance_pending` | `session_id` | A session is a day old and still has no attendance. |
| `payment_overdue` | `student_id` | A student's credits went negative. |
| `class_over_capacity` | `target_key` | A class or group has more students than its capacity. |
| `personnel_invite_accepted` | `personnel_id` | An invited staff member activated their account. |

Each reminder is sent once per user and session. Users only receive pushes for clubs they can access.
MD, weight: 7)]
class NotificationSettingsController extends Controller
{
    /**
     * Register a device for push.
     *
     * Call after sign-in, and again whenever Expo hands the app a new token. The token is tied to the current
     * access token, so logging out stops pushes to this device. Registering a token that belongs to another
     * account (the phone changed hands) moves it to this one. Returns 201 the first time, 200 afterwards.
     */
    #[Response(201, 'The token was registered for the first time. Same body as 200.')]
    public function storePushToken(StorePushTokenRequest $request): JsonResponse
    {
        $accessToken = $request->user()->currentAccessToken();

        $pushToken = DevicePushToken::query()->updateOrCreate(
            ['token' => $request->validated('token')],
            [
                'user_id' => $request->user()->id,
                'personal_access_token_id' => $accessToken instanceof PersonalAccessToken && $accessToken->exists ? $accessToken->id : null,
                'platform' => $request->validated('platform'),
                'device_name' => $request->validated('device_name'),
                'client_ref' => $request->validated('client_ref'),
                'last_used_at' => now(),
            ],
        );

        return response()->json([
            'data' => [
                /** @example ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx] */
                'token' => $pushToken->token,
                /**
                 * @var 'ios'|'android'|null
                 *
                 * @example android
                 */
                'platform' => $pushToken->platform,
                /** @example Pixel 8 */
                'device_name' => $pushToken->device_name,
            ],
        ], $pushToken->wasRecentlyCreated ? HttpResponse::HTTP_CREATED : HttpResponse::HTTP_OK);
    }

    /**
     * Unregister a device.
     *
     * Stops pushes to this token, e.g. when the user turns notifications off in the OS. Logging out does this
     * automatically. Unknown tokens are ignored.
     *
     * @status 204
     */
    public function destroyPushToken(DestroyPushTokenRequest $request): HttpResponse
    {
        $request->user()->pushTokens()->where('token', $request->validated('token'))->delete();

        return response()->noContent();
    }

    /**
     * Notification preferences.
     *
     * One entry per notification type, in a fixed order, with the user's saved flags or the defaults
     * (in-app on, email off, push on). The settings screen's "تنبيه قبل الحصص" and "تذكير تسجيل الحضور"
     * toggles are the `push` flags of `session_starting_soon` and `session_attendance_reminder`.
     */
    public function preferences(Request $request): AnonymousResourceCollection
    {
        return NotificationPreferenceResource::collection($this->preferenceList($request->user()));
    }

    /**
     * Update notification preferences.
     *
     * Send only the types and flags that change; anything omitted keeps its current value. Returns the full,
     * updated list.
     */
    public function updatePreferences(UpdateNotificationPreferencesRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();

        foreach ($request->validated('preferences') as $row) {
            $current = $user->preferenceFor($row['type']);

            NotificationPreference::query()->updateOrCreate(
                ['user_id' => $user->id, 'type' => $row['type']],
                [
                    'in_app' => $row['in_app'] ?? $current->in_app,
                    'email' => $row['email'] ?? $current->email,
                    'push' => $row['push'] ?? $current->push,
                ],
            );
        }

        return NotificationPreferenceResource::collection($this->preferenceList($user));
    }

    /**
     * Saved preferences, or unsaved defaults, for every registered type in registry order.
     *
     * @return array<int, NotificationPreference>
     */
    private function preferenceList(User $user): array
    {
        $saved = $user->notificationPreferences()->get()->keyBy('type');

        return collect(Registry::types())
            ->map(fn (string $type): NotificationPreference => $saved->get($type) ?? $user->preferenceFor($type))
            ->all();
    }
}
