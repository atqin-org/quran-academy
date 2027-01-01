<?php

use App\Models\DevicePushToken;
use App\Models\NotificationSetting;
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
        'club_name' => 'نادي الاختبار',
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
            && $messages[0]['channelId'] === 'default'
            && $messages[0]['data']['type'] === 'payment_overdue'
            && $messages[0]['data']['student_id'] === 7;
    });

    expect(DevicePushToken::whereNull('last_used_at')->count())->toBe(0);
});

it('says only the kind of alert and the club unless detail is on', function () {
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
    $user = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    Http::assertSent(function (Request $request) {
        $message = json_decode($request->body(), true)[0];

        return $message['title'] === 'دفع متأخر'
            && $message['body'] === 'نادي الاختبار'
            && ! str_contains($request->body(), 'أحمد علي')
            && ! str_contains($request->body(), '-2');
    });
});

it('falls back to the association name when the alert names no club', function () {
    config(['app.name' => 'جمعية الاختبار']);
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
    $user = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id]);

    (new ExpoPushChannel)->send($user, new PaymentOverdue(['student_id' => 7, 'student_name' => 'أحمد علي', 'sessions_credit' => -2]));

    Http::assertSent(fn (Request $request) => json_decode($request->body(), true)[0]['body'] === 'جمعية الاختبار');
});

it('sends the notification\'s own text when the admin turned detail on', function () {
    NotificationSetting::set(NotificationSetting::PUSH_DETAIL, true);
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
    $user = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    Http::assertSent(function (Request $request) {
        $message = json_decode($request->body(), true)[0];

        return $message['title'] === 'دفع متأخر' && str_contains($message['body'], 'أحمد علي') && str_contains($message['body'], '-2');
    });
});

it('tells each device which of the app\'s accounts the push is for', function () {
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok'], ['status' => 'ok']]])]);
    $user = User::factory()->create();
    $phone = DevicePushToken::factory()->create(['user_id' => $user->id, 'client_ref' => 'https://club.example.org#12']);
    $older = DevicePushToken::factory()->create(['user_id' => $user->id, 'client_ref' => null]);

    (new ExpoPushChannel)->send($user, overdueNotification());

    Http::assertSent(function (Request $request) use ($phone, $older) {
        $byToken = collect(json_decode($request->body(), true))->keyBy('to');

        return $byToken[$phone->token]['data']['account'] === 'https://club.example.org#12'
            && $byToken[$phone->token]['data']['student_id'] === 7
            && ! array_key_exists('account', $byToken[$older->token]['data']);
    });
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
