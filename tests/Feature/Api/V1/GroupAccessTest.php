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

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->subject = Subject::factory()->create();

    $group = fn (string $name, int $order): Group => Group::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'name' => $name,
        'order' => $order,
    ]);
    $this->groupA = $group('أ', 1);
    $this->groupB = $group('ب', 2);

    // Limited to group أ of the class.
    $this->limited = User::factory()->create(['role' => 'teacher']);
    $this->limited->clubs()->attach($this->club);
    $this->limited->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    $this->limited->groupRestrictions()->attach($this->groupA);

    $this->wholeClass = User::factory()->create(['role' => 'teacher']);
    $this->wholeClass->clubs()->attach($this->club);

    $student = fn (?Group $group): Student => Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => $group?->id,
    ]);
    $this->ownStudent = $student($this->groupA);
    $this->otherStudent = $student($this->groupB);
    $this->ungroupedStudent = $student(null);

    $program = fn (?Group $group): Program => Program::factory()->create([
        'subject_id' => $this->subject->id,
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => $group?->id,
        'start_date' => '2026-09-05',
        'end_date' => '2026-09-18',
        'days_of_week' => ['Sat', 'Tue'],
    ]);
    $this->ownProgram = $program($this->groupA);
    $this->otherProgram = $program($this->groupB);
    $this->classProgram = $program(null);

    $session = fn (Program $program): ProgramSession => ProgramSession::factory()->create([
        'program_id' => $program->id,
        'session_date' => '2026-09-08',
        'start_time' => '13:30',
        'end_time' => '16:30',
        'status' => 'scheduled',
        'is_optional' => false,
    ]);
    $this->ownSession = $session($this->ownProgram);
    $this->otherSession = $session($this->otherProgram);
    $this->classSession = $session($this->classProgram);

    $this->studentPayload = fn (array $changes = []): array => array_replace([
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
        'insurance' => false,
    ], $changes);

    $this->programPayload = fn (array $changes = []): array => array_replace([
        'name' => 'برنامج الخريف',
        'subject_id' => $this->subject->id,
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
        'start_date' => '2026-09-05',
        'end_date' => '2026-09-18',
        'days_of_week' => ['Sat', 'Tue'],
    ], $changes);
});

it('reports API version 6', function () {
    $this->getJson('/api/v1/server')->assertOk()->assertJsonPath('api_version', 6);
});

it('lists only the students of the user groups', function () {
    Sanctum::actingAs($this->limited);

    $this->getJson('/api/v1/students')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->ownStudent->id);
});

it('lists the whole class for a user without group limits', function () {
    Sanctum::actingAs($this->wholeClass);

    $this->getJson('/api/v1/students')->assertOk()->assertJsonCount(3, 'data');
});

it('forbids a student outside the user groups', function (string $which) {
    Sanctum::actingAs($this->limited);
    $student = $which === 'other group' ? $this->otherStudent : $this->ungroupedStudent;

    $this->getJson("/api/v1/students/{$student->id}")->assertForbidden();
    $this->deleteJson("/api/v1/students/{$student->id}")->assertForbidden();
    $this->getJson("/api/v1/students/{$student->id}/payments")->assertForbidden();
    $this->putJson("/api/v1/students/{$student->id}", ($this->studentPayload)(['group_id' => $this->groupA->id]))->assertForbidden();

    expect($student->fresh()->trashed())->toBeFalse();
})->with(['other group', 'no group']);

it('makes a limited user register a student in one of their groups', function () {
    Sanctum::actingAs($this->limited);

    $this->postJson('/api/v1/students', ($this->studentPayload)())
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['group_id' => User::FORBIDDEN_GROUP_MESSAGE]);

    $this->postJson('/api/v1/students', ($this->studentPayload)(['group_id' => $this->groupB->id]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('group_id');

    expect(Student::where('first_name', 'إلياس')->exists())->toBeFalse();

    $this->postJson('/api/v1/students', ($this->studentPayload)(['group_id' => $this->groupA->id]))
        ->assertCreated()
        ->assertJsonPath('data.first_name', 'إلياس');
});

it('refuses moving a student out of the user groups', function () {
    Sanctum::actingAs($this->limited);

    $this->putJson("/api/v1/students/{$this->ownStudent->id}", ($this->studentPayload)(['group_id' => $this->groupB->id]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('group_id');

    expect($this->ownStudent->fresh()->group_id)->toBe($this->groupA->id);
});

it('says which programs the user may change', function () {
    Sanctum::actingAs($this->limited);

    $programs = collect($this->getJson('/api/v1/programs')->assertOk()->assertJsonCount(2, 'data')->json('data'))
        ->pluck('can_manage', 'id');

    expect($programs->all())->toEqual([$this->ownProgram->id => true, $this->classProgram->id => false]);

    Sanctum::actingAs($this->wholeClass);

    expect(collect($this->getJson('/api/v1/programs')->json('data'))->pluck('can_manage')->all())->toBe([true, true, true]);
});

it('forbids a limited user from changing a whole-class program or one of another group', function () {
    Sanctum::actingAs($this->limited);

    $this->getJson("/api/v1/programs/{$this->classProgram->id}")->assertOk()->assertJsonPath('data.can_manage', false);
    $this->putJson("/api/v1/programs/{$this->classProgram->id}", ($this->programPayload)(['group_id' => $this->groupA->id]))->assertForbidden();
    $this->deleteJson("/api/v1/programs/{$this->classProgram->id}")->assertForbidden();
    $this->postJson("/api/v1/programs/{$this->classProgram->id}/sessions", ['session_date' => '2026-09-20'])->assertForbidden();
    $this->getJson("/api/v1/programs/{$this->otherProgram->id}")->assertForbidden();

    expect(Program::count())->toBe(3);
});

it('makes a limited user create programs for their groups only', function () {
    Sanctum::actingAs($this->limited);

    $this->postJson('/api/v1/programs', ($this->programPayload)())
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['group_id' => User::FORBIDDEN_GROUP_MESSAGE]);
    $this->postJson('/api/v1/programs', ($this->programPayload)(['group_id' => $this->groupB->id]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('group_id');

    $this->postJson('/api/v1/programs', ($this->programPayload)(['group_id' => $this->groupA->id]))
        ->assertCreated()
        ->assertJsonPath('data.group.id', $this->groupA->id)
        ->assertJsonPath('data.can_manage', true);
});

it('refuses moving a program of the user group to the whole class', function () {
    Sanctum::actingAs($this->limited);

    $this->putJson("/api/v1/programs/{$this->ownProgram->id}", ($this->programPayload)())
        ->assertUnprocessable()
        ->assertJsonValidationErrors('group_id');

    expect($this->ownProgram->fresh()->group_id)->toBe($this->groupA->id);
});

it('lists the sessions the user can open, counting their own students', function () {
    Attendance::create(['session_id' => $this->classSession->id, 'student_id' => $this->ownStudent->id, 'group_id' => $this->groupA->id, 'status' => 'present']);
    Attendance::create(['session_id' => $this->classSession->id, 'student_id' => $this->otherStudent->id, 'group_id' => $this->groupB->id, 'status' => 'present']);
    Sanctum::actingAs($this->limited);

    $sessions = collect($this->getJson('/api/v1/sessions')->assertOk()->assertJsonCount(2, 'data')->json('data'))->keyBy('id');

    expect($sessions->keys()->sort()->values()->all())->toBe(collect([$this->ownSession->id, $this->classSession->id])->sort()->values()->all())
        ->and($sessions[$this->classSession->id]['expected_count'])->toBe(1)
        ->and($sessions[$this->classSession->id]['attendance_count'])->toBe(1)
        ->and($sessions[$this->classSession->id]['program']['can_manage'])->toBeFalse();

    Sanctum::actingAs($this->wholeClass);

    $classSession = collect($this->getJson('/api/v1/sessions')->assertJsonCount(3, 'data')->json('data'))->firstWhere('id', $this->classSession->id);

    expect($classSession['expected_count'])->toBe(3)->and($classSession['attendance_count'])->toBe(2);
});

it('shows only the user students on a whole-class sheet', function () {
    Sanctum::actingAs($this->limited);

    $this->getJson("/api/v1/sessions/{$this->classSession->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data.students')
        ->assertJsonPath('data.students.0.id', $this->ownStudent->id);

    $this->getJson("/api/v1/sessions/{$this->otherSession->id}")->assertForbidden();
});

it('records attendance in a whole-class session for the user students only', function () {
    Sanctum::actingAs($this->limited);

    $this->putJson("/api/v1/sessions/{$this->classSession->id}/attendances/{$this->otherStudent->id}", ['status' => 'present'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('student_id');

    $this->putJson("/api/v1/sessions/{$this->classSession->id}/attendances/{$this->ownStudent->id}", ['status' => 'present'])
        ->assertOk();

    expect(Attendance::where('session_id', $this->classSession->id)->pluck('student_id')->all())->toBe([$this->ownStudent->id]);
});

it('forbids a limited user from changing a whole-class session', function () {
    Sanctum::actingAs($this->limited);

    $this->postJson("/api/v1/sessions/{$this->classSession->id}/cancel")->assertForbidden();
    $this->putJson("/api/v1/sessions/{$this->classSession->id}/optional", ['is_optional' => true])->assertForbidden();
    $this->putJson("/api/v1/sessions/{$this->classSession->id}", ['session_date' => '2026-09-09', 'start_time' => null, 'end_time' => null])->assertForbidden();

    $this->postJson("/api/v1/sessions/{$this->ownSession->id}/cancel")->assertOk()->assertJsonPath('data.status', 'canceled');

    expect($this->classSession->fresh()->status)->toBe('scheduled');
});

it('offers a limited user only their groups', function () {
    Sanctum::actingAs($this->limited);

    $this->getJson("/api/v1/groups?club_id={$this->club->id}&category_id={$this->category->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->groupA->id)
        ->assertJsonPath('meta.restricted', true);

    Sanctum::actingAs($this->wholeClass);

    $this->getJson("/api/v1/groups?club_id={$this->club->id}&category_id={$this->category->id}")
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.restricted', false);
});

it('keeps balances and statistics to the user students', function () {
    Sanctum::actingAs($this->limited);

    $this->getJson('/api/v1/payments/balances')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/statistics/summary')->assertOk()->assertJsonPath('data.students_count', 1);

    Sanctum::actingAs($this->wholeClass);

    $this->getJson('/api/v1/payments/balances')->assertOk()->assertJsonCount(3, 'data');
});
