<?php

use App\Models\DevicePushToken;
use App\Models\NotificationPreference;
use App\Models\User;
use App\Notifications\Channels\ExpoPushChannel;
use App\Notifications\Registry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

const VALID_PUSH_TOKEN = 'ExponentPushToken[abcdefghijklmnop123456]';

it('registers a push token linked to the current access token', function () {
    $user = User::factory()->create();
    $accessToken = $user->createToken('Pixel 8');

    $this->withToken($accessToken->plainTextToken)
        ->postJson('/api/v1/me/push-tokens', ['token' => VALID_PUSH_TOKEN, 'platform' => 'android', 'device_name' => 'Pixel 8'])
        ->assertCreated()
        ->assertJsonPath('data.token', VALID_PUSH_TOKEN)
        ->assertJsonPath('data.platform', 'android');

    $row = DevicePushToken::first();
    expect($row->user_id)->toBe($user->id)
        ->and($row->personal_access_token_id)->toBe($accessToken->accessToken->id);
});

it('keeps the app\'s account reference with the device, and updates it', function () {
    Sanctum::actingAs(User::factory()->create());

    $this->postJson('/api/v1/me/push-tokens', ['token' => VALID_PUSH_TOKEN, 'client_ref' => 'https://club.example.org#12'])->assertCreated();
    expect(DevicePushToken::sole()->client_ref)->toBe('https://club.example.org#12');

    $this->postJson('/api/v1/me/push-tokens', ['token' => VALID_PUSH_TOKEN, 'client_ref' => 'https://club.example.org#31'])->assertOk();
    expect(DevicePushToken::sole()->client_ref)->toBe('https://club.example.org#31');

    $this->postJson('/api/v1/me/push-tokens', ['token' => VALID_PUSH_TOKEN, 'client_ref' => str_repeat('a', 256)])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('client_ref');
});

it('re-registering a token is idempotent and moves it to the new account', function () {
    $previousOwner = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $previousOwner->id, 'token' => VALID_PUSH_TOKEN]);
    $user = User::factory()->create();
    Sanctum::actingAs($user);

    $this->postJson('/api/v1/me/push-tokens', ['token' => VALID_PUSH_TOKEN, 'platform' => 'ios'])->assertOk();
    $this->postJson('/api/v1/me/push-tokens', ['token' => VALID_PUSH_TOKEN, 'platform' => 'ios'])->assertOk();

    expect(DevicePushToken::count())->toBe(1)
        ->and(DevicePushToken::first()->user_id)->toBe($user->id);
});

it('rejects a malformed push token', function (string $token) {
    Sanctum::actingAs(User::factory()->create());

    $this->postJson('/api/v1/me/push-tokens', ['token' => $token])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('token');
})->with(['fcm-looking-token', 'ExponentPushToken[]', 'ExponentPushToken']);

it('unregisters only the user own token', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    DevicePushToken::factory()->create(['user_id' => $user->id, 'token' => VALID_PUSH_TOKEN]);
    $othersToken = DevicePushToken::factory()->create(['user_id' => $other->id]);
    Sanctum::actingAs($user);

    $this->deleteJson('/api/v1/me/push-tokens', ['token' => VALID_PUSH_TOKEN])->assertNoContent();
    $this->deleteJson('/api/v1/me/push-tokens', ['token' => $othersToken->token])->assertNoContent();

    expect(DevicePushToken::pluck('id')->all())->toBe([$othersToken->id]);
});

it('drops the device push tokens on logout', function () {
    $user = User::factory()->create();
    $phone = $user->createToken('phone');
    $tablet = $user->createToken('tablet');
    DevicePushToken::factory()->create(['user_id' => $user->id, 'personal_access_token_id' => $phone->accessToken->id]);
    $kept = DevicePushToken::factory()->create(['user_id' => $user->id, 'personal_access_token_id' => $tablet->accessToken->id]);

    $this->withToken($phone->plainTextToken)->postJson('/api/v1/auth/logout')->assertOk();

    expect(DevicePushToken::pluck('id')->all())->toBe([$kept->id]);
});

it('lists every notification type with defaults', function () {
    Sanctum::actingAs(User::factory()->create());

    $response = $this->getJson('/api/v1/me/notification-preferences')->assertOk();

    expect($response->json('data'))->toHaveCount(count(Registry::all()));

    $reminder = collect($response->json('data'))->firstWhere('type', Registry::SESSION_STARTING_SOON);
    expect($reminder)->toMatchArray([
        'allow_email' => false,
        'allow_push' => true,
        'in_app' => true,
        'email' => false,
        'push' => true,
    ]);
});

it('updates only the flags that were sent', function () {
    $user = User::factory()->create();
    NotificationPreference::create([
        'user_id' => $user->id,
        'type' => Registry::PAYMENT_OVERDUE,
        'in_app' => true,
        'email' => true,
        'push' => true,
    ]);
    Sanctum::actingAs($user);

    $this->putJson('/api/v1/me/notification-preferences', [
        'preferences' => [
            ['type' => Registry::PAYMENT_OVERDUE, 'push' => false],
            ['type' => Registry::SESSION_ATTENDANCE_REMINDER, 'push' => false],
        ],
    ])->assertOk();

    $payment = $user->preferenceFor(Registry::PAYMENT_OVERDUE);
    $reminder = $user->preferenceFor(Registry::SESSION_ATTENDANCE_REMINDER);

    expect($payment->push)->toBeFalse()
        ->and($payment->email)->toBeTrue()
        ->and($payment->in_app)->toBeTrue()
        ->and($reminder->exists)->toBeTrue()
        ->and($reminder->push)->toBeFalse()
        ->and($reminder->in_app)->toBeTrue();
});

it('validates preference updates', function () {
    Sanctum::actingAs(User::factory()->create());

    $this->putJson('/api/v1/me/notification-preferences', [
        'preferences' => [['type' => 'made_up', 'push' => 'maybe']],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['preferences.0.type', 'preferences.0.push']);
});

it('sends push only when the user has a device and push enabled', function () {
    $user = User::factory()->create();

    expect($user->notificationChannelsFor(Registry::PAYMENT_OVERDUE))->toBe(['database']);

    DevicePushToken::factory()->create(['user_id' => $user->id]);

    expect($user->notificationChannelsFor(Registry::PAYMENT_OVERDUE))
        ->toBe(['database', ExpoPushChannel::class]);

    NotificationPreference::create([
        'user_id' => $user->id,
        'type' => Registry::PAYMENT_OVERDUE,
        'in_app' => false,
        'email' => true,
        'push' => true,
    ]);

    expect($user->notificationChannelsFor(Registry::PAYMENT_OVERDUE))
        ->toBe(['database', ExpoPushChannel::class]);
});

it('never emails a push-only notification type', function () {
    $user = User::factory()->create();
    NotificationPreference::create([
        'user_id' => $user->id,
        'type' => Registry::SESSION_STARTING_SOON,
        'in_app' => true,
        'email' => true,
        'push' => false,
    ]);

    expect($user->notificationChannelsFor(Registry::SESSION_STARTING_SOON))->toBe(['database']);
});
