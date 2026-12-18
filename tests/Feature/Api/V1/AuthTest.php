<?php

use App\Models\Club;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

function loginPayload(User $user, array $overrides = []): array
{
    return array_merge([
        'email' => $user->email,
        'password' => 'password',
        'device_name' => 'Pixel 8',
    ], $overrides);
}

it('exposes public server discovery info', function () {
    config(['app.name' => 'نادي الاختبار', 'app.timezone' => 'Africa/Algiers']);

    $this->getJson('/api/v1/server')
        ->assertOk()
        ->assertExactJson([
            'name' => 'نادي الاختبار',
            'api_version' => 2,
            'timezone' => 'Africa/Algiers',
            'login_field' => 'email',
        ]);
});

it('issues a token and returns the user on login', function () {
    $club = Club::factory()->create();
    $user = User::factory()->create(['role' => 'teacher']);
    $user->clubs()->attach($club);

    $response = $this->postJson('/api/v1/auth/login', loginPayload($user));

    $response->assertOk()
        ->assertJsonStructure(['token', 'user' => ['id', 'name', 'last_name', 'email', 'role', 'must_change_password', 'clubs']])
        ->assertJsonPath('user.id', $user->id)
        ->assertJsonPath('user.role', 'teacher')
        ->assertJsonPath('user.clubs.0.id', $club->id)
        ->assertJsonPath('user.avatar', ['style' => 'initials', 'color' => null, 'variant' => null, 'mode' => null, 'tones' => null])
        ->assertJsonMissingPath('user.password');

    expect($user->tokens()->count())->toBe(1)
        ->and($user->tokens()->first()->name)->toBe('Pixel 8');
});

it('does not start a web session on api login', function () {
    $user = User::factory()->create();

    $this->postJson('/api/v1/auth/login', loginPayload($user))->assertOk();

    $this->assertGuest('web');
});

it('rejects a wrong password', function () {
    $user = User::factory()->create();

    $this->postJson('/api/v1/auth/login', loginPayload($user, ['password' => 'wrong']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('email');

    expect($user->tokens()->count())->toBe(0);
});

it('explains a failed login in Arabic', function () {
    app()->setLocale('ar');
    $user = User::factory()->create();

    $this->postJson('/api/v1/auth/login', loginPayload($user, ['password' => 'wrong']))
        ->assertUnprocessable()
        ->assertJsonPath('errors.email.0', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
});

it('explains a lockout in Arabic with the wait time', function () {
    app()->setLocale('ar');
    $user = User::factory()->create();

    foreach (range(1, 5) as $attempt) {
        $this->postJson('/api/v1/auth/login', loginPayload($user, ['password' => 'wrong']));
    }

    $message = $this->postJson('/api/v1/auth/login', loginPayload($user))->json('errors.email.0');

    expect($message)->toStartWith('محاولات تسجيل دخول كثيرة. يرجى المحاولة مجددًا بعد ')
        ->and($message)->toMatch('/\d+ ثانية\.$/u');
});

it('requires a device name', function () {
    $user = User::factory()->create();

    $this->postJson('/api/v1/auth/login', loginPayload($user, ['device_name' => '']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('device_name');
});

it('rejects pending users', function () {
    $user = User::factory()->create(['status' => 'pending']);

    $this->postJson('/api/v1/auth/login', loginPayload($user))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('email');

    expect($user->tokens()->count())->toBe(0);
});

it('locks out after five failed attempts', function () {
    $user = User::factory()->create();

    foreach (range(1, 5) as $attempt) {
        $this->postJson('/api/v1/auth/login', loginPayload($user, ['password' => 'wrong']));
    }

    $response = $this->postJson('/api/v1/auth/login', loginPayload($user));

    $response->assertUnprocessable();
    expect($response->json('errors.email.0'))->not->toBe(trans('auth.failed'));
    expect($user->tokens()->count())->toBe(0);
});

it('returns the current user from /me', function () {
    $user = User::factory()->create();
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/me')
        ->assertOk()
        ->assertJsonPath('data.id', $user->id);
});

it('returns 401 json without a token', function () {
    $this->getJson('/api/v1/me')->assertUnauthorized();
    $this->get('/api/v1/me')->assertUnauthorized();
});

it('revokes only the current token on logout', function () {
    $user = User::factory()->create();
    $phoneToken = $user->createToken('phone')->plainTextToken;
    $user->createToken('tablet');

    $this->withToken($phoneToken)->postJson('/api/v1/auth/logout')->assertOk();

    expect($user->tokens()->pluck('name')->all())->toBe(['tablet']);
});

it('blocks api routes until a forced password change is done', function () {
    $user = User::factory()->create(['must_change_password' => true]);
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/me')
        ->assertOk()
        ->assertJsonPath('data.must_change_password', true);

    $this->putJson('/api/v1/auth/password', [
        'current_password' => 'password',
        'password' => 'N3w-Passw0rd!',
        'password_confirmation' => 'N3w-Passw0rd!',
    ])->assertOk()->assertJsonPath('data.must_change_password', false);

    expect($user->fresh()->must_change_password)->toBeFalse();
});

it('returns a password_change_required code on gated routes', function () {
    $user = User::factory()->create(['must_change_password' => true]);
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/sessions')
        ->assertForbidden()
        ->assertJsonPath('code', 'password_change_required');
});

it('validates the password change', function () {
    Sanctum::actingAs(User::factory()->create());

    $this->putJson('/api/v1/auth/password', [
        'current_password' => 'wrong',
        'password' => 'short',
        'password_confirmation' => 'other',
    ])->assertUnprocessable()->assertJsonValidationErrors(['current_password', 'password']);
});

it('sends a reset link for forgot password', function () {
    Notification::fake();
    $user = User::factory()->create();

    $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();

    Notification::assertSentTo($user, ResetPassword::class);
});

it('rejects forgot password for an unknown email', function () {
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('email');
});
