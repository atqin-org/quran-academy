<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Hizb;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\AhzabAthmanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(AhzabAthmanSeeder::class);

    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->teacher->clubs()->attach($this->club);

    $this->program = Program::factory()->create([
        'name' => 'البرنامج الصيفي',
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
        'start_date' => '2026-07-01',
        'end_date' => '2026-09-30',
    ]);

    $this->augustSession = ProgramSession::factory()->create(['program_id' => $this->program->id, 'session_date' => '2026-08-10', 'status' => 'completed']);
    $this->julySession = ProgramSession::factory()->create(['program_id' => $this->program->id, 'session_date' => '2026-07-10', 'status' => 'completed']);
    ProgramSession::factory()->create(['program_id' => $this->program->id, 'session_date' => '2026-09-10', 'status' => 'scheduled']);
    ProgramSession::factory()->create(['program_id' => $this->program->id, 'session_date' => '2026-09-11', 'status' => 'canceled']);

    $this->strong = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'first_name' => 'أ', 'last_hizb_ascending' => 30, 'last_hizb_descending' => null]);
    $this->weak = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'first_name' => 'ب', 'last_hizb_ascending' => 6, 'last_hizb_descending' => null]);

    // Out of scope: another club the teacher cannot access.
    $outsider = Student::factory()->create(['club_id' => Club::factory(), 'category_id' => $this->category->id, 'last_hizb_ascending' => 60]);
    Attendance::factory()->create(['session_id' => $this->augustSession->id, 'student_id' => $outsider->id, 'status' => 'absent']);

    foreach ([
        [$this->augustSession, $this->strong, 'present', 'great'],
        [$this->augustSession, $this->weak, 'late_excused', 'mid'],
        [$this->julySession, $this->strong, 'absent', null],
        [$this->julySession, $this->weak, 'excused', null],
    ] as [$session, $student, $status, $rating]) {
        Attendance::factory()->create([
            'session_id' => $session->id,
            'student_id' => $student->id,
            'status' => $status,
            'memorization_rating' => $rating,
        ]);
    }

    foreach ([[1, 'good'], [2, 'good'], [2, 'bad']] as [$hizbNumber, $rating]) {
        Repetition::factory()->create([
            'session_id' => $this->augustSession->id,
            'student_id' => $this->strong->id,
            'hizb_id' => Hizb::where('number', $hizbNumber)->value('id'),
            'tester_user_id' => $this->teacher->id,
            'overall_rating' => $rating,
        ]);
    }
});

it('summarizes the accessible scope', function () {
    Sanctum::actingAs($this->teacher);

    $data = $this->getJson('/api/v1/statistics/summary')->assertOk()->json('data');

    expect($data['students_count'])->toBe(2)
        ->and($data['memorization'])->toBe(['average_hizbs' => 18, 'average_percentage' => 30])
        ->and($data['repetition'])->toBe(['average_hizbs' => 1, 'average_percentage' => 1.7])
        ->and($data['attendance']['by_status'])->toBe(['present' => 1, 'late_excused' => 1, 'absent' => 1, 'excused' => 1, 'kicked' => 0])
        ->and($data['attendance']['attended'])->toBe(2)
        ->and($data['attendance']['total'])->toBe(3)
        ->and($data['attendance']['rate'])->toBe(66.7)
        ->and($data['ratings']['memorization'])->toBe(['great' => 1, 'good' => 0, 'mid' => 1, 'bad' => 0, 'not_memorized' => 0])
        ->and($data['ratings']['repetition'])->toBe(['great' => 0, 'good' => 2, 'mid' => 0, 'bad' => 1, 'not_memorized' => 0])
        ->and($data['programs'])->toHaveCount(1)
        ->and($data['programs'][0])->toMatchArray([
            'id' => $this->program->id,
            'start_date' => '2026-07-01',
            'end_date' => '2026-09-30',
            'sessions_completed' => 2,
            'sessions_total' => 3,
        ])
        ->and(array_column($data['ranking'], 'id'))->toBe([$this->strong->id, $this->weak->id])
        ->and($data['ranking'][0]['memorization']['percentage'])->toEqual(50);
});

it('limits attendance and ratings to the date range', function () {
    Sanctum::actingAs($this->teacher);

    $data = $this->getJson('/api/v1/statistics/summary?from=2026-08-01&to=2026-08-31')->assertOk()->json('data');

    expect($data['attendance']['by_status']['absent'])->toBe(0)
        ->and($data['attendance']['rate'])->toEqual(100)
        ->and($data['ratings']['memorization']['great'])->toBe(1)
        ->and($data['students_count'])->toBe(2);
});

it('returns zeros for a user with no access', function () {
    $stranger = User::factory()->create(['role' => 'teacher']);
    Sanctum::actingAs($stranger);

    $data = $this->getJson('/api/v1/statistics/summary')->assertOk()->json('data');

    expect($data['students_count'])->toBe(0)
        ->and($data['attendance']['rate'])->toBeNull()
        ->and($data['programs'])->toBe([])
        ->and($data['ranking'])->toBe([]);
});

it('forbids a program outside the user scope', function () {
    $foreign = Program::factory()->create(['club_id' => Club::factory(), 'category_id' => $this->category->id]);
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/statistics/summary?program_id='.$foreign->id)->assertForbidden();
});

it('lets an admin include every club', function () {
    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

    $this->getJson('/api/v1/statistics/summary')->assertOk()->assertJsonPath('data.students_count', 3);
});

it('caps the ranking and validates filters', function () {
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/statistics/summary?ranking_limit=1')->assertOk()->assertJsonCount(1, 'data.ranking');
    $this->getJson('/api/v1/statistics/summary?from=2026-09-01&to=2026-08-01&ranking_limit=500')
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['to', 'ranking_limit']);
});
