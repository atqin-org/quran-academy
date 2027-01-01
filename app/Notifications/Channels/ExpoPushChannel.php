<?php

namespace App\Notifications\Channels;

use App\Models\DevicePushToken;
use App\Models\NotificationSetting;
use App\Models\User;
use App\Notifications\Registry;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Sends a notification to every device the user registered, through Expo's push service.
 *
 * The notification must implement `toExpoPush(object $notifiable): array{title:string, body:string, data?:array<string, mixed>}`.
 * Failures are logged and never thrown, so a push outage cannot break the
 * database / mail channels or abort a notifier pass.
 *
 * A push travels through Expo and Google or Apple. Unless the admin turned detail on, its text is only the
 * kind of alert and the club, and the app reads the rest from this server. Each message also carries, as
 * `data.account`, what the app called the account when it registered the device, so a phone signed in to
 * several servers opens the right one.
 */
class ExpoPushChannel
{
    /**
     * Expo accepts at most 100 messages per request.
     */
    private const BATCH_SIZE = 100;

    /**
     * The Android channel the app creates. Android shows nothing for a channel the device does not have.
     */
    private const ANDROID_CHANNEL = 'default';

    public function send(object $notifiable, Notification $notification): void
    {
        if (! $notifiable instanceof User || ! method_exists($notification, 'toExpoPush')) {
            return;
        }

        /** @var array<string, string|null> $accounts Account reference by token. */
        $accounts = $notifiable->pushTokens()->pluck('client_ref', 'token')->all();
        if ($accounts === []) {
            return;
        }

        $message = $notification->toExpoPush($notifiable);

        if (! NotificationSetting::pushShowsDetail()) {
            $message = $this->withoutDetail($message, $notification);
        }

        foreach (array_chunk($accounts, self::BATCH_SIZE, true) as $batch) {
            $this->sendBatch($batch, $message, $notifiable->id);
        }
    }

    /**
     * The same push saying only which kind of alert it is and where it comes from.
     *
     * @param  array{title:string, body:string, data?:array<string, mixed>}  $message
     * @return array{title:string, body:string, data?:array<string, mixed>}
     */
    private function withoutDetail(array $message, Notification $notification): array
    {
        $type = $message['data']['type'] ?? null;
        $context = property_exists($notification, 'context') && is_array($notification->context) ? $notification->context : [];

        $message['title'] = (is_string($type) ? Registry::get($type)['label'] ?? null : null) ?? 'تنبيه جديد';
        $message['body'] = (string) ($context['club_name'] ?? config('app.name'));

        return $message;
    }

    /**
     * @param  array<string, string|null>  $accounts  Account reference by token
     * @param  array{title:string, body:string, data?:array<string, mixed>}  $message
     */
    private function sendBatch(array $accounts, array $message, int $userId): void
    {
        $tokens = array_map('strval', array_keys($accounts));

        $payload = array_map(fn (string $token): array => [
            'to' => $token,
            'title' => $message['title'],
            'body' => $message['body'],
            'data' => (object) (($message['data'] ?? []) + array_filter(['account' => $accounts[$token]])),
            'sound' => 'default',
            'priority' => 'high',
            'channelId' => self::ANDROID_CHANNEL,
        ], $tokens);

        try {
            $request = Http::acceptJson()->asJson()->timeout(10);

            if ($accessToken = config('services.expo.access_token')) {
                $request = $request->withToken($accessToken);
            }

            $response = $request->post(config('services.expo.push_url'), $payload);
        } catch (Throwable $exception) {
            Log::error('Expo push request failed', ['user_id' => $userId, 'exception' => $exception->getMessage()]);

            return;
        }

        if ($response->failed()) {
            Log::error('Expo push rejected', ['user_id' => $userId, 'status' => $response->status(), 'body' => $response->body()]);

            return;
        }

        $this->handleTickets($tokens, $response->json('data', []), $userId);

        DevicePushToken::query()->whereIn('token', $tokens)->update(['last_used_at' => now()]);
    }

    /**
     * Tickets come back in the same order as the messages. Drop tokens the device no longer accepts.
     *
     * @param  array<int, string>  $tokens
     * @param  array<int, array<string, mixed>>  $tickets
     */
    private function handleTickets(array $tokens, array $tickets, int $userId): void
    {
        $unregistered = [];

        foreach ($tickets as $index => $ticket) {
            if (($ticket['status'] ?? null) !== 'error') {
                continue;
            }

            $error = $ticket['details']['error'] ?? null;

            if ($error === 'DeviceNotRegistered' && isset($tokens[$index])) {
                $unregistered[] = $tokens[$index];

                continue;
            }

            Log::warning('Expo push ticket error', [
                'user_id' => $userId,
                'error' => $error,
                'message' => $ticket['message'] ?? null,
            ]);
        }

        if ($unregistered !== []) {
            DevicePushToken::query()->whereIn('token', $unregistered)->delete();
        }
    }
}
