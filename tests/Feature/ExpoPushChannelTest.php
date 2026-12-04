<?php

use App\Models\DevicePushToken;
use App\Models\User;
use App\Notifications\Channels\ExpoPushChannel;
use App\Notifications\Payments\PaymentOverdue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

function overdueNotification(): PaymentOverdue
{
    return new PaymentOverdue([
        'student_id' => 7,
        'student_name' => 'أحمد علي',
        'sessions_credit' => -2,
        'manage_url' => '/students/7/payment',
    ]);
}

it('posts one message per device to expo', function () {
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok', 'id' => 'a'], ['status' => 'ok', 'id' => 'b']]])]);
    $user = User::factory()->create();
    $tokens = DevicePushToken::factory()->count(2)->create(['user_id' => $user->id, 'last_used_at' => null]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    Http::assertSentCount(1);
    Http::assertSent(function (Request $request) use ($tokens) {
        $messages = json_decode($request->body(), true);

        return $request->url() === 'https://exp.host/--/api/v2/push/send'
            && count($messages) === 2
            && collect($messages)->pluck('to')->sort()->values()->all() === $tokens->pluck('token')->sort()->values()->all()
            && $messages[0]['title'] === 'دفع متأخر'
            && str_contains($messages[0]['body'], 'أحمد علي')
            && $messages[0]['data']['student_id'] === 7;
    });

    expect(DevicePushToken::whereNull('last_used_at')->count())->toBe(0);
});

it('sends the expo access token when configured', function () {
    config(['services.expo.access_token' => 'secret-token']);
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
    $user = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    Http::assertSent(fn (Request $request) => $request->hasHeader('Authorization', 'Bearer secret-token'));
});

it('does nothing for a user without devices', function () {
    Http::fake();

    (new ExpoPushChannel)->send(User::factory()->create(), overdueNotification());

    Http::assertNothingSent();
});

it('batches more than 100 devices', function () {
    Http::fake(['exp.host/*' => Http::response(['data' => []])]);
    $user = User::factory()->create();
    DevicePushToken::factory()->count(101)->create(['user_id' => $user->id]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    Http::assertSentCount(2);
});

it('removes tokens expo reports as no longer registered', function () {
    $user = User::factory()->create();
    $gone = DevicePushToken::factory()->create(['user_id' => $user->id, 'token' => 'ExponentPushToken[gone]']);
    $kept = DevicePushToken::factory()->create(['user_id' => $user->id, 'token' => 'ExponentPushToken[kept]']);

    Http::fake(function (Request $request) {
        return Http::response(['data' => collect($request->data())->map(fn (array $message) => $message['to'] === 'ExponentPushToken[gone]'
            ? ['status' => 'error', 'message' => 'not registered', 'details' => ['error' => 'DeviceNotRegistered']]
            : ['status' => 'ok', 'id' => 'x'])->all()]);
    });

    (new ExpoPushChannel)->send($user, overdueNotification());

    expect(DevicePushToken::pluck('id')->all())->toBe([$kept->id])
        ->and(DevicePushToken::find($gone->id))->toBeNull();
});

it('never throws when expo is down', function () {
    Http::fake(['exp.host/*' => Http::response('oops', 503)]);
    $user = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    expect(DevicePushToken::count())->toBe(1);
});

it('never throws on a connection failure', function () {
    Http::fake(fn () => throw new ConnectionException('timeout'));
    $user = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    expect(DevicePushToken::count())->toBe(1);
});

it('is used by targeted notifiers for users with a device', function () {
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
    $user = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id]);

    $user->notify(overdueNotification());

    Http::assertSentCount(1);
    expect($user->notifications()->count())->toBe(1);
});
