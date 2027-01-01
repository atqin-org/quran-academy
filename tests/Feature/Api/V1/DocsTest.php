<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('serves the openapi document to admins', function () {
    $admin = User::factory()->create(['role' => 'admin']);

    $response = $this->actingAs($admin)->get('/docs/api.json');

    $response->assertOk();
    expect(array_keys($response->json('paths')))->toEqualCanonicalizing([
        '/server',
        '/app-release',
        '/auth/login',
        '/auth/forgot-password',
        '/auth/logout',
        '/auth/password',
        '/me',
        '/me/push-tokens',
        '/me/notification-preferences',
        '/students',
        '/statistics/summary',
        '/quran/ahzab',
        '/programs',
        '/programs/{program}',
        '/programs/{program}/sessions',
        '/subjects',
        '/sessions',
        '/sessions/{session}',
        '/sessions/{session}/cancel',
        '/sessions/{session}/optional',
        '/sessions/{session}/attendances/{student}',
        '/sessions/{session}/attendances/{student}/memorization',
        '/sessions/{session}/students/{student}/repetitions',
        '/students/{student}',
        '/students/{student}/restore',
        '/students/{student}/payments',
        '/payments/balances',
        '/student-options',
        '/groups',
        '/notifications',
        '/notifications/read-all',
        '/notifications/{notification}/read',
    ])->and($response->json('components.securitySchemes'))->not->toBeEmpty();
});

it('documents the password-change 403 on gated endpoints only', function () {
    $spec = $this->actingAs(User::factory()->create(['role' => 'admin']))->get('/docs/api.json')->json();

    expect($spec['paths']['/sessions']['get']['responses']['403']['content']['application/json']['schema']['properties']['code']['enum'])
        ->toBe(['password_change_required'])
        ->and($spec['paths']['/me']['get']['responses'])->not->toHaveKey('403')
        ->and($spec['paths']['/server']['get']['responses'])->not->toHaveKey('403');
});

it('orders the endpoint groups for the mobile flow', function () {
    $spec = $this->actingAs(User::factory()->create(['role' => 'admin']))->get('/docs/api.json')->json();

    expect(array_column($spec['tags'], 'name'))->toBe([
        'Server', 'Auth', 'Reference data', 'Sessions', 'Attendance', 'Students', 'Statistics', 'Notifications', 'Payments',
    ])->and($spec['info']['description'])->toContain('password_change_required');
});

it('hides the api docs from non-admins', function (string $role) {
    $user = User::factory()->create(['role' => $role]);

    $this->actingAs($user)->get('/docs/api.json')->assertForbidden();
})->with(['teacher', 'staff', 'moderator']);

it('hides the api docs from guests', function () {
    $this->get('/docs/api.json')->assertForbidden();
});
