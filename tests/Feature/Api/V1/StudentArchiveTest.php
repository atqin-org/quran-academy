<?php

use App\Models\Category;
use App\Models\Club;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Activitylog\Models\Activity;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->club = Club::factory()->create();
    $this->otherClub = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->blockedCategory = Category::factory()->create();

    $this->staff = User::factory()->create(['role' => 'staff']);
    $this->staff->clubs()->attach($this->club);
    $this->staff->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);

    $this->admin = User::factory()->create(['role' => 'admin']);

    $this->student = Student::factory()->create([
        'first_name' => 'إلياس',
        'last_name' => 'بوزيان',
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
    ]);
});

it('requires a token', function (string $method, string $uri) {
    $this->json($method, str_replace('{id}', (string) $this->student->id, $uri))->assertUnauthorized();
})->with([
    'archive' => ['DELETE', '/api/v1/students/{id}'],
    'restore' => ['POST', '/api/v1/students/{id}/restore'],
]);

it('lets staff archive a student of their class', function () {
    Sanctum::actingAs($this->staff);

    $this->deleteJson("/api/v1/students/{$this->student->id}")
        ->assertOk()
        ->assertJsonPath('data.id', $this->student->id)
        ->assertJsonPath('data.is_deleted', true);

    $this->assertSoftDeleted('students', ['id' => $this->student->id]);

    $log = Activity::query()->where('log_name', 'student')->where('event', 'archived')->first();
    expect($log)->not->toBeNull()
        ->and($log->causer_id)->toBe($this->staff->id)
        ->and($log->subject_id)->toBe($this->student->id);
});

it('refuses to archive a student outside the user\'s scope', function (string $scope) {
    $student = Student::factory()->create($scope === 'club'
        ? ['club_id' => $this->otherClub->id, 'category_id' => $this->category->id]
        : ['club_id' => $this->club->id, 'category_id' => $this->blockedCategory->id]);
    Sanctum::actingAs($this->staff);

    $this->deleteJson("/api/v1/students/{$student->id}")->assertForbidden();

    $this->assertNotSoftDeleted('students', ['id' => $student->id]);
})->with(['club', 'category']);

it('answers 404 when archiving a student who is already archived', function () {
    $this->student->delete();
    Sanctum::actingAs($this->staff);

    $this->deleteJson("/api/v1/students/{$this->student->id}")->assertNotFound();
});

it('lists archived students only when asked, within the user\'s scope', function () {
    $active = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);
    $outside = Student::factory()->create(['club_id' => $this->otherClub->id, 'category_id' => $this->category->id]);
    $this->student->delete();
    $outside->delete();
    Sanctum::actingAs($this->staff);

    $this->getJson('/api/v1/students?archived=1')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->student->id)
        ->assertJsonPath('data.0.is_deleted', true);

    $this->getJson('/api/v1/students')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $active->id);
});

it('searches inside the archive', function () {
    $other = Student::factory()->create([
        'first_name' => 'مريم',
        'last_name' => 'حداد',
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
    ]);
    $this->student->delete();
    $other->delete();
    Sanctum::actingAs($this->staff);

    $this->getJson('/api/v1/students?archived=1&search='.urlencode('مريم'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $other->id);
});

it('rejects a malformed archived filter', function () {
    Sanctum::actingAs($this->staff);

    $this->getJson('/api/v1/students?archived=maybe')->assertUnprocessable()->assertJsonValidationErrors('archived');
});

it('lets an admin restore an archived student', function () {
    $this->student->delete();
    Sanctum::actingAs($this->admin);

    $this->postJson("/api/v1/students/{$this->student->id}/restore")
        ->assertOk()
        ->assertJsonPath('data.id', $this->student->id)
        ->assertJsonPath('data.is_deleted', false);

    $this->assertNotSoftDeleted('students', ['id' => $this->student->id]);
    expect(Activity::query()->where('log_name', 'student')->where('event', 'restored')->exists())->toBeTrue();
});

it('refuses restoring to everyone but admins', function (string $role) {
    $this->student->delete();
    $user = User::factory()->create(['role' => $role]);
    $user->clubs()->attach($this->club);
    Sanctum::actingAs($user);

    $this->postJson("/api/v1/students/{$this->student->id}/restore")->assertForbidden();

    $this->assertSoftDeleted('students', ['id' => $this->student->id]);
})->with(['staff', 'moderator', 'teacher']);

it('answers 404 when restoring a student who is not archived', function () {
    Sanctum::actingAs($this->admin);

    $this->postJson("/api/v1/students/{$this->student->id}/restore")->assertNotFound();
});
