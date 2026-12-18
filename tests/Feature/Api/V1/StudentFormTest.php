<?php

use App\Models\Category;
use App\Models\Club;
use App\Models\Group;
use App\Models\Guardian;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->club = Club::factory()->create();
    $this->otherClub = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->blockedCategory = Category::factory()->create();

    $this->assistant = User::factory()->create(['role' => 'staff']);
    $this->assistant->clubs()->attach($this->club);
    $this->assistant->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    Sanctum::actingAs($this->assistant);

    $this->payload = fn (array $changes = []): array => array_replace([
        'first_name' => 'إلياس',
        'last_name' => 'بوزيان',
        'gender' => 'male',
        'birthdate' => '2016-03-14',
        'social_status' => 'mid',
        'chronic_disease' => null,
        'father' => ['name' => 'صالح', 'job' => 'معلم', 'phone' => '0550123456'],
        'mother' => ['name' => null, 'job' => null, 'phone' => null],
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'subscription' => 1000,
        'memorization_direction' => 'descending',
        'insurance' => true,
    ], $changes);
});

it('registers a student with a guardian and insurance', function () {
    $this->postJson('/api/v1/students', ($this->payload)())
        ->assertCreated()
        ->assertJsonPath('data.first_name', 'إلياس')
        ->assertJsonPath('data.profile.birthdate', '2016-03-14')
        ->assertJsonPath('data.guardians.father', ['name' => 'صالح', 'phone' => '0550123456', 'job' => 'معلم'])
        ->assertJsonPath('data.guardians.mother', null)
        ->assertJsonPath('data.subscription.monthly_fee', 1000)
        ->assertJsonPath('data.subscription.last_payment.type', 'ins');

    $this->assertDatabaseHas('payments', ['type' => 'ins', 'value' => 300, 'user_id' => $this->assistant->id]);
});

it('refuses a student who is already registered, even archived', function (bool $archived, string $message) {
    $existing = Student::factory()->create(['first_name' => 'الياس', 'last_name' => 'بوزيان', 'birthdate' => '2016-03-14']);
    if ($archived) {
        $existing->delete();
    }

    $this->postJson('/api/v1/students', ($this->payload)())
        ->assertJsonValidationErrors(['first_name' => $message]);
    expect(Student::withTrashed()->count())->toBe(1)
        ->and(Guardian::where('phone', '0550123456')->count())->toBe(0);
})->with([
    'active' => [false, 'يوجد طالب مسجل بالفعل'],
    'archived' => [true, 'يوجد طالب مؤرشف'],
]);

it('validates the student form', function (array $changes, string $field) {
    $this->postJson('/api/v1/students', ($this->payload)($changes))->assertJsonValidationErrorFor($field);
})->with([
    'first name' => [['first_name' => ''], 'first_name'],
    'gender' => [['gender' => 'x'], 'gender'],
    'too young' => [['birthdate' => now()->subYear()->format('Y-m-d')], 'birthdate'],
    'no phone' => [['father' => ['name' => 'صالح'], 'mother' => null], 'father.phone'],
    'wrong phone' => [['father' => ['phone' => '0450123456']], 'father.phone'],
    'social status' => [['social_status' => 'rich'], 'social_status'],
    'subscription' => [['subscription' => null], 'subscription'],
    'category' => [['category_id' => 999999], 'category_id'],
]);

it('accepts the mother\'s phone alone', function () {
    $this->postJson('/api/v1/students', ($this->payload)(['father' => null, 'mother' => ['phone' => '0661234567'], 'insurance' => false]))
        ->assertCreated()
        ->assertJsonPath('data.guardians.father', null)
        ->assertJsonPath('data.subscription.last_payment', null);
});

it('forbids registering outside the user\'s access', function () {
    $this->postJson('/api/v1/students', ($this->payload)(['category_id' => $this->blockedCategory->id]))->assertForbidden();
    $this->postJson('/api/v1/students', ($this->payload)(['club_id' => $this->otherClub->id]))->assertForbidden();
    expect(Student::count())->toBe(0);
});

it('updates a student and keeps the stored documents', function () {
    $father = Guardian::factory()->create(['gender' => 'male', 'phone' => '0550000000']);
    $student = Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'father_id' => $father->id,
        'mother_id' => null,
        'sessions_credit' => 4,
        'picture' => 'students/pictures/a.jpg',
        'file' => 'students/files/b.pdf',
    ]);

    $this->putJson("/api/v1/students/{$student->id}", ($this->payload)([
        'subscription' => 800,
        'mother' => ['name' => 'سعاد', 'phone' => '0661234567'],
    ]))
        ->assertOk()
        ->assertJsonPath('data.first_name', 'إلياس')
        ->assertJsonPath('data.subscription.monthly_fee', 800)
        ->assertJsonPath('data.guardians.father.phone', '0550123456')
        ->assertJsonPath('data.guardians.mother.name', 'سعاد')
        ->assertJsonPath('data.credits.remaining', 4);

    $student->refresh();
    expect($student->picture)->toBe('students/pictures/a.jpg')
        ->and($student->file)->toBe('students/files/b.pdf')
        ->and($student->father_id)->toBe($father->id)
        ->and($student->payments()->count())->toBe(0);
});

it('forbids editing a student outside the user\'s access or moving one there', function () {
    $blocked = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->blockedCategory->id]);
    $mine = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'first_name' => 'سليم']);

    $this->putJson("/api/v1/students/{$blocked->id}", ($this->payload)())->assertForbidden();
    $this->putJson("/api/v1/students/{$mine->id}", ($this->payload)(['category_id' => $this->blockedCategory->id]))->assertForbidden();
    expect($mine->refresh()->first_name)->toBe('سليم');
});

it('lists the clubs and categories the user can pick', function () {
    $this->getJson('/api/v1/student-options')
        ->assertOk()
        ->assertJsonPath('data.clubs', [['id' => $this->club->id, 'name' => $this->club->name, 'category_ids' => [$this->category->id]]])
        ->assertJsonCount(1, 'data.categories')
        ->assertJsonPath('data.categories.0.id', $this->category->id)
        ->assertJsonPath('data.insurance_fee', 300);
});

it('lists the active groups of a class', function () {
    $group = Group::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'is_active' => true]);
    Group::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'is_active' => false]);

    $this->getJson("/api/v1/groups?club_id={$this->club->id}&category_id={$this->category->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $group->id);

    $this->getJson("/api/v1/groups?club_id={$this->club->id}&category_id={$this->blockedCategory->id}")->assertForbidden();
    $this->getJson('/api/v1/groups')->assertJsonValidationErrors(['club_id', 'category_id']);
});

it('requires signing in', function (string $method, string $uri) {
    app('auth')->forgetGuards();

    $this->json($method, $uri)->assertUnauthorized();
})->with([
    ['GET', '/api/v1/notifications'],
    ['GET', '/api/v1/payments/balances'],
    ['GET', '/api/v1/student-options'],
    ['POST', '/api/v1/students'],
]);
