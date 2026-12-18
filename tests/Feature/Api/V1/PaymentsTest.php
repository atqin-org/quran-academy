<?php

use App\Models\Category;
use App\Models\Club;
use App\Models\ClubCategorySession;
use App\Models\Payment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->travelTo('2026-12-17 10:00:00');

    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->blockedCategory = Category::factory()->create();
    ClubCategorySession::create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'sessions_per_month' => 8]);

    $this->assistant = User::factory()->create(['role' => 'staff', 'name' => 'نسيمة', 'last_name' => 'قادري']);
    $this->assistant->clubs()->attach($this->club);
    $this->assistant->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);

    $this->makeStudent = fn (array $attributes = []): Student => Student::factory()->create($attributes + [
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'subscription' => 1000,
        'sessions_credit' => 2,
        'subscription_expire_at' => null,
        'insurance_expire_at' => '2026-10-31',
    ]);
    $this->student = ($this->makeStudent)();

    Sanctum::actingAs($this->assistant);
});

it('returns the account of a student', function () {
    Payment::factory()->create([
        'student_id' => $this->student->id,
        'user_id' => $this->assistant->id,
        'type' => 'sub',
        'value' => 1000,
        'start_at' => '2026-11-20',
        'end_at' => '2026-12-20',
    ]);

    $this->getJson("/api/v1/students/{$this->student->id}/payments")
        ->assertOk()
        ->assertJsonPath('data.monthly_fee', 1000)
        ->assertJsonPath('data.sessions_per_month', 8)
        ->assertJsonPath('data.credits.remaining', 2)
        ->assertJsonPath('data.next_start_at', '2026-12-20')
        ->assertJsonPath('data.insurance.renewal_open', true)
        ->assertJsonPath('data.insurance.next_expiry', '2027-10-31')
        ->assertJsonPath('data.payments.0.recorded_by', 'نسيمة قادري');
});

it('records a subscription payment as the signed-in user', function () {
    $someoneElse = User::factory()->create();

    $this->postJson("/api/v1/students/{$this->student->id}/payments", [
        'type' => 'sub',
        'value' => 2500,
        'user_id' => $someoneElse->id,
    ])
        ->assertCreated()
        // floor(2500 / 1000) = 2 months of 8 sessions on top of the 2 left.
        ->assertJsonPath('data.credits.remaining', 18)
        ->assertJsonPath('data.paid_until', '2027-02-17');

    $this->assertDatabaseHas('payments', [
        'student_id' => $this->student->id,
        'user_id' => $this->assistant->id,
        'type' => 'sub',
        'value' => 2500,
        'status' => 'in_time',
    ]);
});

it('starts the new period where the last payment ended', function () {
    Payment::factory()->create(['student_id' => $this->student->id, 'type' => 'sub', 'start_at' => '2026-12-05', 'end_at' => '2027-01-05']);

    $this->postJson("/api/v1/students/{$this->student->id}/payments", ['type' => 'sub', 'value' => 1000])
        ->assertCreated()
        ->assertJsonPath('data.paid_until', '2027-02-05');
});

it('records the insurance at its fixed amount until the next october 31', function () {
    $this->postJson("/api/v1/students/{$this->student->id}/payments", ['type' => 'ins', 'value' => 5])
        ->assertCreated()
        ->assertJsonPath('data.insurance.expires_at', '2027-10-31')
        ->assertJsonPath('data.insurance.renewal_open', false)
        ->assertJsonPath('data.credits.remaining', 2);

    $this->assertDatabaseHas('payments', ['student_id' => $this->student->id, 'type' => 'ins', 'value' => 200]);
});

it('refuses the insurance before its last month', function () {
    $this->student->forceFill(['insurance_expire_at' => '2027-10-31'])->save();

    $this->postJson("/api/v1/students/{$this->student->id}/payments", ['type' => 'ins'])->assertJsonValidationErrorFor('type');

    $this->travelTo('2027-10-01 09:00:00');
    $this->postJson("/api/v1/students/{$this->student->id}/payments", ['type' => 'ins'])
        ->assertCreated()
        ->assertJsonPath('data.insurance.expires_at', '2028-10-31');
});

it('refuses a subscription payment for an exempt student', function () {
    $exempt = ($this->makeStudent)(['subscription' => 0]);

    $this->postJson("/api/v1/students/{$exempt->id}/payments", ['type' => 'sub', 'value' => 1000])->assertJsonValidationErrorFor('type');
    expect($exempt->payments()->count())->toBe(0);
});

it('validates a payment', function (array $payload, string $field) {
    $this->postJson("/api/v1/students/{$this->student->id}/payments", $payload)->assertJsonValidationErrorFor($field);
})->with([
    'no type' => [['value' => 1000], 'type'],
    'unknown type' => [['type' => 'camp', 'value' => 1000], 'type'],
    'no value' => [['type' => 'sub'], 'value'],
    'zero' => [['type' => 'sub', 'value' => 0], 'value'],
    'text' => [['type' => 'sub', 'value' => 'ألف'], 'value'],
]);

it('forbids students outside the user\'s categories', function () {
    $blocked = ($this->makeStudent)(['category_id' => $this->blockedCategory->id]);

    $this->getJson("/api/v1/students/{$blocked->id}/payments")->assertForbidden();
    $this->postJson("/api/v1/students/{$blocked->id}/payments", ['type' => 'sub', 'value' => 1000])->assertForbidden();
    expect($blocked->payments()->count())->toBe(0);
});

it('lists balances lowest first with counts and filters', function () {
    $owing = ($this->makeStudent)(['sessions_credit' => -2]);
    $empty = ($this->makeStudent)(['sessions_credit' => 0]);
    $fine = ($this->makeStudent)(['sessions_credit' => 9]);
    $exempt = ($this->makeStudent)(['subscription' => 0, 'sessions_credit' => 0]);
    ($this->makeStudent)(['category_id' => $this->blockedCategory->id, 'sessions_credit' => -9]);
    Payment::factory()->create(['student_id' => $fine->id]);

    $response = $this->getJson('/api/v1/payments/balances')
        ->assertOk()
        ->assertJsonPath('meta.counts', ['out' => 2, 'low' => 1, 'payments_today' => 1]);
    expect(array_column($response->json('data'), 'id'))->toBe([$owing->id, $empty->id, $this->student->id, $fine->id, $exempt->id])
        ->and($response->json('data.3.last_payment_at'))->toBe('2026-12-17')
        ->and($response->json('data.0.last_payment_at'))->toBeNull()
        ->and($response->json('data.4.credits'))->toBe(['unlimited' => true, 'remaining' => null]);

    $ids = fn (string $balance): array => array_column($this->getJson("/api/v1/payments/balances?balance={$balance}")->json('data'), 'id');
    expect($ids('out'))->toBe([$owing->id, $empty->id])
        ->and($ids('low'))->toBe([$this->student->id])
        ->and($ids('ok'))->toBe([$fine->id, $exempt->id]);

    $this->getJson('/api/v1/payments/balances?balance=rich')->assertJsonValidationErrorFor('balance');
});
