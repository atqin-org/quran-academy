<?php

use App\Models\User;
use App\Notifications\Registry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

function notifyUser(User $user, string $type, array $data = [], ?string $readAt = null): string
{
    $id = (string) Str::uuid();
    $user->notifications()->create(['id' => $id, 'type' => $type, 'data' => $data, 'read_at' => $readAt]);

    return $id;
}

beforeEach(function () {
    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->other = User::factory()->create(['role' => 'teacher']);
    Sanctum::actingAs($this->teacher);
});

it('lists only the signed-in user\'s notifications with the unread count', function () {
    notifyUser($this->teacher, Registry::PAYMENT_OVERDUE, ['student_id' => 5, 'sessions_credit' => -2]);
    notifyUser($this->teacher, Registry::SESSION_STARTING_SOON, ['id' => 9], now()->toDateTimeString());
    notifyUser($this->other, Registry::SESSION_STARTING_SOON);

    $response = $this->getJson('/api/v1/notifications')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.unread_count', 1);

    $overdue = collect($response->json('data'))->firstWhere('type', Registry::PAYMENT_OVERDUE);
    expect($overdue['dismissable'])->toBeFalse()
        ->and($overdue['data']['sessions_credit'])->toBe(-2)
        ->and($overdue['read_at'])->toBeNull();

    $this->getJson('/api/v1/notifications?filter=unread')->assertOk()->assertJsonCount(1, 'data');
});

it('marks a dismissable notification as read', function () {
    $id = notifyUser($this->teacher, Registry::SESSION_STARTING_SOON);

    $this->postJson("/api/v1/notifications/{$id}/read")->assertOk()->assertJsonPath('data.id', $id);

    expect($this->teacher->unreadNotifications()->count())->toBe(0);
});

it('refuses to mark a targeted notification as read', function () {
    $id = notifyUser($this->teacher, Registry::PAYMENT_OVERDUE);

    $this->postJson("/api/v1/notifications/{$id}/read")->assertStatus(422);

    expect($this->teacher->unreadNotifications()->count())->toBe(1);
});

it('cannot reach another user\'s notification', function () {
    $id = notifyUser($this->other, Registry::SESSION_STARTING_SOON);

    $this->postJson("/api/v1/notifications/{$id}/read")->assertNotFound();
});

it('marks everything but targeted notifications as read', function () {
    notifyUser($this->teacher, Registry::SESSION_STARTING_SOON);
    notifyUser($this->teacher, Registry::PAYMENT_OVERDUE);
    notifyUser($this->other, Registry::SESSION_STARTING_SOON);

    $this->postJson('/api/v1/notifications/read-all')->assertOk()->assertJsonPath('data.unread_count', 1);

    expect($this->other->unreadNotifications()->count())->toBe(1);
});

it('rejects an unknown filter', function () {
    $this->getJson('/api/v1/notifications?filter=old')->assertJsonValidationErrorFor('filter');
});
