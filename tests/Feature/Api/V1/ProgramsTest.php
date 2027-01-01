<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Group;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Student;
use App\Models\Subject;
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
    $this->subject = Subject::factory()->create(['name' => 'القرآن الكريم']);

    $this->staff = User::factory()->create(['role' => 'staff']);
    $this->staff->clubs()->attach($this->club);
    $this->staff->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    Sanctum::actingAs($this->staff);

    // 2026-09-05 is a Saturday.
    $this->payload = fn (array $changes = []): array => array_replace([
        'name' => 'برنامج الخريف',
        'subject_id' => $this->subject->id,
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
        'start_date' => '2026-09-05',
        'end_date' => '2026-09-18',
        'days_of_week' => ['Sat', 'Tue'],
    ], $changes);

    $this->program = fn (array $attributes = []): Program => Program::factory()->create(array_merge([
        'name' => 'برنامج قائم',
        'subject_id' => $this->subject->id,
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
        'start_date' => '2026-09-05',
        'end_date' => '2026-09-18',
        'days_of_week' => ['Sat', 'Tue'],
    ], $attributes));
});

it('requires a token', function (string $method, string $uri) {
    app('auth')->forgetGuards();

    $this->json($method, $uri)->assertUnauthorized();
})->with([
    'subjects' => ['GET', '/api/v1/subjects'],
    'create' => ['POST', '/api/v1/programs'],
]);

it('lists the subjects', function () {
    $this->getJson('/api/v1/subjects')
        ->assertOk()
        ->assertJsonPath('data', [['id' => $this->subject->id, 'name' => 'القرآن الكريم']]);
});

it('lists programs with their schedule and session count', function () {
    $program = ($this->program)();
    ProgramSession::factory()->count(2)->create(['program_id' => $program->id]);

    $this->getJson('/api/v1/programs')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.subject.name', 'القرآن الكريم')
        ->assertJsonPath('data.0.start_date', '2026-09-05')
        ->assertJsonPath('data.0.end_date', '2026-09-18')
        ->assertJsonPath('data.0.days_of_week', ['Sat', 'Tue'])
        ->assertJsonPath('data.0.sessions_count', 2);
});

it('creates a program and generates a session for every chosen day', function () {
    $response = $this->postJson('/api/v1/programs', ($this->payload)())
        ->assertCreated()
        ->assertJsonPath('data.name', 'برنامج الخريف')
        ->assertJsonPath('data.club.id', $this->club->id)
        ->assertJsonPath('data.group', null)
        ->assertJsonPath('data.days_of_week', ['Sat', 'Tue']);

    expect(array_column($response->json('data.sessions'), 'session_date'))
        ->toBe(['2026-09-05', '2026-09-08', '2026-09-12', '2026-09-15'])
        ->and($response->json('data.sessions.0.status'))->toBe('scheduled');

    $log = Activity::query()->where('log_name', 'program')->where('event', 'created')->first();
    expect($log)->not->toBeNull()->and($log->causer_id)->toBe($this->staff->id);
});

it('creates exactly the sessions that are sent, with their times', function () {
    $response = $this->postJson('/api/v1/programs', ($this->payload)([
        'sessions' => [
            ['date' => '2026-09-05', 'start_time' => '08:00', 'end_time' => '10:00'],
            ['date' => '2026-09-10', 'start_time' => '14:30', 'end_time' => null],
        ],
    ]))->assertCreated();

    expect($response->json('data.sessions'))->toHaveCount(2)
        ->and($response->json('data.sessions.0.start_time'))->toBe('08:00')
        ->and($response->json('data.sessions.0.end_time'))->toBe('10:00')
        ->and($response->json('data.sessions.1.session_date'))->toBe('2026-09-10')
        ->and($response->json('data.sessions.1.start_time'))->toBe('14:30')
        ->and($response->json('data.sessions.1.end_time'))->toBeNull();
});

it('creates a program for one group', function () {
    $group = Group::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);

    $this->postJson('/api/v1/programs', ($this->payload)(['group_id' => $group->id]))
        ->assertCreated()
        ->assertJsonPath('data.group.id', $group->id);
});

it('refuses a program in a class the user cannot access', function (string $scope) {
    $changes = $scope === 'club'
        ? ['club_id' => $this->otherClub->id]
        : ['category_id' => $this->blockedCategory->id];

    $this->postJson('/api/v1/programs', ($this->payload)($changes))->assertForbidden();

    expect(Program::count())->toBe(0);
})->with(['club', 'category']);

it('validates the program form', function (array $changes, string $field) {
    $this->postJson('/api/v1/programs', ($this->payload)($changes))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    expect(Program::count())->toBe(0);
})->with([
    'no name' => [['name' => ''], 'name'],
    'unknown subject' => [['subject_id' => 9999], 'subject_id'],
    'end before start' => [['end_date' => '2026-09-01'], 'end_date'],
    'no days' => [['days_of_week' => []], 'days_of_week'],
    'unknown day' => [['days_of_week' => ['Funday']], 'days_of_week.0'],
    'badly formatted date' => [['start_date' => '05/09/2026'], 'start_date'],
    'two sessions on one date' => [['sessions' => [['date' => '2026-09-05'], ['date' => '2026-09-05']]], 'sessions.0.date'],
    'bad session time' => [['sessions' => [['date' => '2026-09-05', 'start_time' => '8h']]], 'sessions.0.start_time'],
]);

it('shows a program with its sessions and attendance counts', function () {
    $program = ($this->program)();
    $later = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => '2026-09-08', 'status' => 'scheduled']);
    $first = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => '2026-09-05', 'status' => 'completed']);
    $students = Student::factory()->count(2)->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);
    Attendance::factory()->create(['session_id' => $first->id, 'student_id' => $students[0]->id, 'status' => 'present']);

    $this->getJson("/api/v1/programs/{$program->id}")
        ->assertOk()
        ->assertJsonPath('data.id', $program->id)
        ->assertJsonPath('data.subject.id', $this->subject->id)
        ->assertJsonCount(2, 'data.sessions')
        ->assertJsonPath('data.sessions.0.id', $first->id)
        ->assertJsonPath('data.sessions.0.attendance_count', 1)
        ->assertJsonPath('data.sessions.0.expected_count', 2)
        ->assertJsonPath('data.sessions.1.id', $later->id);
});

it('hides a program outside the user\'s scope', function (string $method) {
    $program = ($this->program)(['club_id' => $this->otherClub->id]);

    $this->json($method, "/api/v1/programs/{$program->id}", ($this->payload)())->assertForbidden();

    expect(Program::whereKey($program->id)->value('name'))->toBe('برنامج قائم');
})->with(['GET', 'PUT', 'DELETE']);

it('updates a program and reconciles its sessions by date', function () {
    $program = ($this->program)();
    $kept = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => '2026-09-05', 'start_time' => '08:00', 'end_time' => '10:00', 'status' => 'scheduled']);
    $dropped = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => '2026-09-08', 'status' => 'scheduled']);

    $response = $this->putJson("/api/v1/programs/{$program->id}", ($this->payload)([
        'name' => 'برنامج معدّل',
        'days_of_week' => ['Sat'],
        'sessions' => [
            ['date' => '2026-09-05', 'start_time' => '09:00', 'end_time' => '11:00'],
            ['date' => '2026-09-12', 'start_time' => '09:00', 'end_time' => '11:00'],
        ],
    ]))->assertOk()->assertJsonPath('data.name', 'برنامج معدّل');

    expect(array_column($response->json('data.sessions'), 'session_date'))->toBe(['2026-09-05', '2026-09-12'])
        ->and($response->json('data.sessions.0.id'))->toBe($kept->id)
        ->and($response->json('data.sessions.0.start_time'))->toBe('09:00')
        ->and(ProgramSession::whereKey($dropped->id)->exists())->toBeFalse()
        ->and(Activity::query()->where('log_name', 'program')->where('event', 'updated')->exists())->toBeTrue();
});

it('keeps a session that has attendance even when the update leaves it out', function () {
    $program = ($this->program)();
    $recorded = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => '2026-09-08', 'status' => 'scheduled']);
    $student = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);
    Attendance::factory()->create(['session_id' => $recorded->id, 'student_id' => $student->id, 'status' => 'present']);

    $this->putJson("/api/v1/programs/{$program->id}", ($this->payload)([
        'sessions' => [['date' => '2026-09-05', 'start_time' => '09:00', 'end_time' => '11:00']],
    ]))->assertOk()->assertJsonCount(2, 'data.sessions');

    expect(ProgramSession::whereKey($recorded->id)->exists())->toBeTrue()
        ->and(Attendance::where('session_id', $recorded->id)->count())->toBe(1);
});

it('refuses moving a program to a class the user cannot access', function () {
    $program = ($this->program)();

    $this->putJson("/api/v1/programs/{$program->id}", ($this->payload)(['category_id' => $this->blockedCategory->id]))
        ->assertForbidden();

    expect($program->fresh()->category_id)->toBe($this->category->id);
});

it('deletes a program with its sessions', function () {
    $program = ($this->program)();
    ProgramSession::factory()->count(2)->create(['program_id' => $program->id]);

    $this->deleteJson("/api/v1/programs/{$program->id}")
        ->assertOk()
        ->assertJsonPath('message', 'تم حذف البرنامج بنجاح');

    expect(Program::whereKey($program->id)->exists())->toBeFalse()
        ->and(ProgramSession::where('program_id', $program->id)->count())->toBe(0)
        ->and(Activity::query()->where('log_name', 'program')->where('event', 'deleted')->exists())->toBeTrue();
});
