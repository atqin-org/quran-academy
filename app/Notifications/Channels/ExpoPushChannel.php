<?php

namespace App\Notifications\Channels;

use App\Models\DevicePushToken;
use App\Models\User;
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
 */
class ExpoPushChannel
{
    /**
     * Expo accepts at most 100 messages per request.
     */
    private const BATCH_SIZE = 100;

    public function send(object $notifiable, Notification $notification): void
    {
        if (! $notifiable instanceof User || ! method_exists($notification, 'toExpoPush')) {
            return;
        }

        $tokens = $notifiable->pushTokens()->pluck('token')->all();
        if ($tokens === []) {
            return;
        }

        $message = $notification->toExpoPush($notifiable);

        foreach (array_chunk($tokens, self::BATCH_SIZE) as $batch) {
            $this->sendBatch($batch, $message, $notifiable->id);
        }
    }

    /**
     * @param  array<int, string>  $tokens
     * @param  array{title:string, body:string, data?:array<string, mixed>}  $message
     */
    private function sendBatch(array $tokens, array $message, int $userId): void
    {
        $payload = array_map(fn (string $token): array => [
            'to' => $token,
            'title' => $message['title'],
            'body' => $message['body'],
            'data' => (object) ($message['data'] ?? []),
            'sound' => 'default',
            'priority' => 'high',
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
