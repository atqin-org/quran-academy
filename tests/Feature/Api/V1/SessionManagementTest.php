<?php

use App\Actions\Attendance\RecordAttendanceAction;
use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Program;
use App\Models\ProgramSession;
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

    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->teacher->clubs()->attach($this->club);
    $this->teacher->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    Sanctum::actingAs($this->teacher);

    $this->program = Program::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
    ]);
    $this->foreignProgram = Program::factory()->create([
        'club_id' => $this->otherClub->id,
        'category_id' => $this->category->id,
        'group_id' => null,
    ]);

    $this->session = fn (array $attributes = [], ?Program $program = null): ProgramSession => ProgramSession::factory()->create(array_merge([
        'program_id' => ($program ?? $this->program)->id,
        'session_date' => '2026-08-16',
        'start_time' => '13:30',
        'end_time' => '16:30',
        'status' => 'scheduled',
        'is_optional' => false,
    ], $attributes));

    $this->student = fn (int $credit = 10): Student => Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'subscription' => 1000,
        'sessions_credit' => $credit,
    ]);
});

it('adds an extra session to a program', function () {
    $response = $this->postJson("/api/v1/programs/{$this->program->id}/sessions", [
        'session_date' => '2026-09-12',
        'start_time' => '08:00',
        'end_time' => '10:00',
    ])
        ->assertCreated()
        ->assertJsonPath('data.session_date', '2026-09-12')
        ->assertJsonPath('data.start_time', '08:00')
        ->assertJsonPath('data.end_time', '10:00')
        ->assertJsonPath('data.status', 'scheduled')
        ->assertJsonPath('data.is_optional', false)
        ->assertJsonPath('data.program.id', $this->program->id);

    $this->assertDatabaseHas('program_sessions', ['id' => $response->json('data.id'), 'program_id' => $this->program->id]);

    $log = Activity::query()->where('log_name', 'program_session')->where('event', 'created')->first();
    expect($log)->not->toBeNull()->and($log->properties['type'])->toBe('exceptional');
});

it('adds a session without a time', function () {
    $this->postJson("/api/v1/programs/{$this->program->id}/sessions", ['session_date' => '2026-09-12'])
        ->assertCreated()
        ->assertJsonPath('data.start_time', null)
        ->assertJsonPath('data.end_time', null);
});

it('validates a new session', function (array $body, string $field) {
    $this->postJson("/api/v1/programs/{$this->program->id}/sessions", $body)
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    expect(ProgramSession::count())->toBe(0);
})->with([
    'no date' => [[], 'session_date'],
    'badly formatted date' => [['session_date' => '12/09/2026'], 'session_date'],
    'bad start time' => [['session_date' => '2026-09-12', 'start_time' => '8'], 'start_time'],
    'bad end time' => [['session_date' => '2026-09-12', 'end_time' => '25:00'], 'end_time'],
]);

it('refuses adding a session to a program outside the user\'s scope', function () {
    $this->postJson("/api/v1/programs/{$this->foreignProgram->id}/sessions", ['session_date' => '2026-09-12'])
        ->assertForbidden();

    expect(ProgramSession::count())->toBe(0);
});

it('changes a session\'s date and time and keeps its attendance', function () {
    $session = ($this->session)();
    $student = ($this->student)();
    Attendance::factory()->create(['session_id' => $session->id, 'student_id' => $student->id, 'status' => 'present']);

    $this->putJson("/api/v1/sessions/{$session->id}", [
        'session_date' => '2026-08-20',
        'start_time' => '09:00',
        'end_time' => null,
    ])
        ->assertOk()
        ->assertJsonPath('data.id', $session->id)
        ->assertJsonPath('data.session_date', '2026-08-20')
        ->assertJsonPath('data.start_time', '09:00')
        ->assertJsonPath('data.end_time', null)
        ->assertJsonPath('data.attendance_count', 1);

    expect(Activity::query()->where('log_name', 'program_session')->where('event', 'updated')->exists())->toBeTrue();
});

it('cancels a session and leaves attendance and credits alone', function () {
    $session = ($this->session)();
    $student = ($this->student)(10);
    (new RecordAttendanceAction)->execute($session, $student, 'present');

    $this->postJson("/api/v1/sessions/{$session->id}/cancel")
        ->assertOk()
        ->assertJsonPath('data.status', 'canceled');

    expect($student->fresh()->sessions_credit)->toBe(9)
        ->and(Attendance::where('session_id', $session->id)->count())->toBe(1)
        ->and(Activity::query()->where('log_name', 'program_session')->where('event', 'cancelled')->exists())->toBeTrue();

    $this->getJson('/api/v1/sessions')->assertOk()->assertJsonCount(0, 'data');
});

it('refunds the credit when a session becomes optional and takes it again when required', function () {
    $session = ($this->session)();
    $present = ($this->student)(10);
    $excused = ($this->student)(10);
    $unlimited = Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'subscription' => 0,
        'sessions_credit' => 0,
    ]);
    (new RecordAttendanceAction)->execute($session, $present, 'present');
    (new RecordAttendanceAction)->execute($session, $excused, 'excused');
    (new RecordAttendanceAction)->execute($session, $unlimited, 'present');
    expect($present->fresh()->sessions_credit)->toBe(9)->and($excused->fresh()->sessions_credit)->toBe(10);

    $this->putJson("/api/v1/sessions/{$session->id}/optional", ['is_optional' => true])
        ->assertOk()
        ->assertJsonPath('data.is_optional', true);

    expect($present->fresh()->sessions_credit)->toBe(10)
        ->and($excused->fresh()->sessions_credit)->toBe(10)
        ->and($unlimited->fresh()->sessions_credit)->toBe(0);

    $this->putJson("/api/v1/sessions/{$session->id}/optional", ['is_optional' => false])
        ->assertOk()
        ->assertJsonPath('data.is_optional', false);

    expect($present->fresh()->sessions_credit)->toBe(9)
        ->and($excused->fresh()->sessions_credit)->toBe(10)
        ->and(Activity::query()->where('log_name', 'program_session')->where('event', 'optional_toggled')->count())->toBe(2);
});

it('does not move credits when the optional value does not change', function () {
    $session = ($this->session)(['is_optional' => true]);
    $student = ($this->student)(10);
    (new RecordAttendanceAction)->execute($session, $student, 'present');

    $this->putJson("/api/v1/sessions/{$session->id}/optional", ['is_optional' => true])->assertOk();

    expect($student->fresh()->sessions_credit)->toBe(10);
});

it('validates the optional value', function () {
    $session = ($this->session)();

    $this->putJson("/api/v1/sessions/{$session->id}/optional", [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('is_optional');
});

it('refuses managing a session outside the user\'s scope', function (string $method, string $suffix, array $body) {
    $session = ($this->session)([], $this->foreignProgram);

    $this->json($method, "/api/v1/sessions/{$session->id}{$suffix}", $body)->assertForbidden();

    $fresh = $session->fresh();
    expect($fresh->status)->toBe('scheduled')
        ->and($fresh->is_optional)->toBeFalse()
        ->and($fresh->session_date->format('Y-m-d'))->toBe('2026-08-16');
})->with([
    'update' => ['PUT', '', ['session_date' => '2026-08-20']],
    'cancel' => ['POST', '/cancel', []],
    'optional' => ['PUT', '/optional', ['is_optional' => true]],
]);
