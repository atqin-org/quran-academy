<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Group;
use App\Models\Hizb;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\RepetitionThumn;
use App\Models\Student;
use App\Models\Thoman;
use App\Models\User;
use Database\Seeders\AhzabAthmanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->blockedCategory = Category::factory()->create();
    $this->otherClub = Club::factory()->create();

    // Teacher: this club, restricted to one category. No access to otherClub.
    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->teacher->clubs()->attach($this->club);
    $this->teacher->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);

    $this->program = Program::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
    ]);
});

function apiSession(Program $program, array $attributes = []): ProgramSession
{
    return ProgramSession::factory()->create(array_merge([
        'program_id' => $program->id,
        'session_date' => '2026-08-16',
        'start_time' => '13:30',
        'end_time' => '16:30',
        'status' => 'scheduled',
        'is_optional' => false,
    ], $attributes));
}

it('requires a token for read endpoints', function (string $uri) {
    $this->getJson($uri)->assertUnauthorized();
})->with(['/api/v1/sessions', '/api/v1/programs', '/api/v1/quran/ahzab']);

it('lists the 60 ahzab with their athman', function () {
    $this->seed(AhzabAthmanSeeder::class);
    Sanctum::actingAs($this->teacher);

    $response = $this->getJson('/api/v1/quran/ahzab')->assertOk();

    expect($response->json('data'))->toHaveCount(60)
        ->and($response->json('data.0.number'))->toBe(1)
        ->and($response->json('data.0.athman'))->toHaveCount(8)
        ->and($response->json('data.0.athman.0'))->toHaveKeys(['id', 'number', 'start']);
});

it('lists only accessible programs', function () {
    Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->blockedCategory->id]);
    Program::factory()->create(['club_id' => $this->otherClub->id, 'category_id' => $this->category->id]);
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/programs')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->program->id)
        ->assertJsonPath('data.0.club.id', $this->club->id);
});

it('lists sessions with counts and formatted dates', function () {
    $session = apiSession($this->program);
    $students = Student::factory()->count(3)->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);
    Attendance::factory()->create(['session_id' => $session->id, 'student_id' => $students[0]->id, 'status' => 'present']);
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/sessions')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $session->id)
        ->assertJsonPath('data.0.session_date', '2026-08-16')
        ->assertJsonPath('data.0.start_time', '13:30')
        ->assertJsonPath('data.0.end_time', '16:30')
        ->assertJsonPath('data.0.program.id', $this->program->id)
        ->assertJsonPath('data.0.attendance_count', 1)
        ->assertJsonPath('data.0.expected_count', 3)
        ->assertJsonStructure(['meta' => ['server_time', 'total', 'current_page'], 'links']);
});

it('hides sessions outside the user access scope', function () {
    apiSession($this->program);
    apiSession(Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->blockedCategory->id]));
    apiSession(Program::factory()->create(['club_id' => $this->otherClub->id, 'category_id' => $this->category->id]));
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/sessions')->assertOk()->assertJsonCount(1, 'data');
});

it('lets an admin see every session', function () {
    apiSession($this->program);
    apiSession(Program::factory()->create(['club_id' => $this->otherClub->id, 'category_id' => $this->category->id]));
    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

    $this->getJson('/api/v1/sessions')->assertOk()->assertJsonCount(2, 'data');
});

it('excludes canceled sessions unless asked', function () {
    apiSession($this->program);
    apiSession($this->program, ['status' => 'canceled']);
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/sessions')->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/sessions?include_canceled=1')->assertJsonCount(2, 'data');
});

it('filters sessions by date range and program', function () {
    $otherProgram = Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);
    $inRange = apiSession($this->program, ['session_date' => '2026-08-10']);
    apiSession($this->program, ['session_date' => '2026-07-01']);
    apiSession($otherProgram, ['session_date' => '2026-08-11']);
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/sessions?from=2026-08-01&to=2026-08-31&program_id='.$this->program->id)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $inRange->id);
});

it('orders sessions by date then start time', function () {
    $late = apiSession($this->program, ['session_date' => '2026-08-10', 'start_time' => '16:00']);
    $early = apiSession($this->program, ['session_date' => '2026-08-10', 'start_time' => '08:00']);
    $next = apiSession($this->program, ['session_date' => '2026-08-11', 'start_time' => '07:00']);
    Sanctum::actingAs($this->teacher);

    expect($this->getJson('/api/v1/sessions')->json('data.*.id'))->toBe([$early->id, $late->id, $next->id])
        ->and($this->getJson('/api/v1/sessions?order=desc')->json('data.*.id'))->toBe([$next->id, $late->id, $early->id]);
});

it('validates session list filters', function () {
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/sessions?from=16-08-2026&order=sideways&per_page=500')
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['from', 'order', 'per_page']);
});

it('returns the attendance sheet for a session', function () {
    $this->seed(AhzabAthmanSeeder::class);
    $session = apiSession($this->program);
    $group = Group::factory()->forClubCategory($this->club, $this->category)->create();

    $student = Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => $group->id,
        'first_name' => 'أحمد',
        'memorization_direction' => 'descending',
        'last_hizb_descending' => 46,
    ]);
    $unrecorded = Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'first_name' => 'يوسف',
    ]);

    $hizb = Hizb::where('number', 50)->first();
    $thoman = Thoman::where('hizb_id', $hizb->id)->orderBy('number')->first();
    Attendance::factory()->create([
        'session_id' => $session->id,
        'student_id' => $student->id,
        'status' => 'late_excused',
        'excusedReason' => 'ازدحام',
        'hizb_id' => $hizb->id,
        'thoman_id' => $thoman->id,
        'memorization_rating' => 'great',
    ]);
    $repetition = Repetition::factory()->create([
        'session_id' => $session->id,
        'student_id' => $student->id,
        'hizb_id' => $hizb->id,
        'tester_user_id' => $this->teacher->id,
        'overall_rating' => 'good',
    ]);
    RepetitionThumn::factory()->create(['repetition_id' => $repetition->id, 'thoman_id' => $thoman->id, 'result' => 'bad', 'mistakes_count' => 2]);

    Sanctum::actingAs($this->teacher);

    $response = $this->getJson("/api/v1/sessions/{$session->id}")->assertOk();

    $response->assertJsonPath('data.session.id', $session->id)
        ->assertJsonPath('data.session.program.id', $this->program->id)
        ->assertJsonCount(2, 'data.students')
        ->assertJsonPath('data.students.0.id', $student->id)
        ->assertJsonPath('data.students.0.group.id', $group->id)
        ->assertJsonPath('data.students.0.attendance.status', 'late_excused')
        ->assertJsonPath('data.students.0.attendance.reason', 'ازدحام')
        ->assertJsonPath('data.students.0.attendance.memorization_rating', 'great')
        ->assertJsonPath('data.students.0.memorization.total_hizbs', 15)
        ->assertJsonPath('data.students.0.memorization.direction', 'descending')
        ->assertJsonPath('data.students.0.repetition.tested_hizbs', 1)
        ->assertJsonPath('data.students.0.repetitions.0.hizb_number', 50)
        ->assertJsonPath('data.students.0.repetitions.0.thumns.0.result', 'bad')
        ->assertJsonPath('data.students.0.repetitions.0.thumns.0.mistakes_count', 2)
        ->assertJsonPath('data.students.1.id', $unrecorded->id)
        ->assertJsonPath('data.students.1.attendance', null);
});

it('keeps historical students with an attendance row on the sheet', function () {
    $session = apiSession($this->program);
    $moved = Student::factory()->create(['club_id' => $this->otherClub->id, 'category_id' => $this->category->id]);
    Attendance::factory()->create(['session_id' => $session->id, 'student_id' => $moved->id, 'status' => 'present']);
    $moved->delete();
    Sanctum::actingAs($this->teacher);

    $this->getJson("/api/v1/sessions/{$session->id}")
        ->assertOk()
        ->assertJsonPath('data.students.0.id', $moved->id)
        ->assertJsonPath('data.students.0.is_deleted', true);
});

it('does not mark a session completed when it is opened', function () {
    $session = apiSession($this->program);
    Sanctum::actingAs($this->teacher);

    $this->getJson("/api/v1/sessions/{$session->id}")->assertOk();

    expect($session->fresh()->status)->toBe('scheduled');
});

it('forbids opening a session outside the user access scope', function () {
    $session = apiSession(Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->blockedCategory->id]));
    Sanctum::actingAs($this->teacher);

    $this->getJson("/api/v1/sessions/{$session->id}")->assertForbidden();
});

it('returns 404 json for an unknown session', function () {
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/sessions/999999')->assertNotFound()->assertJsonStructure(['message']);
});
