<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Group;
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
    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->blockedCategory = Category::factory()->create();

    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->teacher->clubs()->attach($this->club);
    $this->teacher->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);

    $this->session = ProgramSession::factory()->create([
        'program_id' => Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]),
    ]);
});

function listedStudent(array $attributes = []): Student
{
    return Student::factory()->create(array_merge([
        'club_id' => test()->club->id,
        'category_id' => test()->category->id,
        'last_hizb_ascending' => null,
        'last_hizb_descending' => null,
    ], $attributes));
}

function recordStatuses(Student $student, array $statuses): void
{
    foreach ($statuses as $status) {
        Attendance::factory()->create([
            'session_id' => ProgramSession::factory()->create(['program_id' => test()->session->program_id])->id,
            'student_id' => $student->id,
            'status' => $status,
        ]);
    }
}

it('lists accessible students with progress and the latest rating', function () {
    $student = listedStudent(['first_name' => 'أحمد', 'last_hizb_ascending' => 6, 'last_hizb_descending' => 55]);
    Attendance::factory()->create(['session_id' => $this->session->id, 'student_id' => $student->id, 'status' => 'present', 'memorization_rating' => 'mid']);
    $later = ProgramSession::factory()->create(['program_id' => $this->session->program_id]);
    Attendance::factory()->create(['session_id' => $later->id, 'student_id' => $student->id, 'status' => 'present', 'memorization_rating' => 'great']);
    Attendance::factory()->create(['session_id' => ProgramSession::factory()->create(['program_id' => $this->session->program_id])->id, 'student_id' => $student->id, 'status' => 'absent', 'memorization_rating' => null]);

    Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->blockedCategory->id]);
    Student::factory()->create(['club_id' => Club::factory(), 'category_id' => $this->category->id]);
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/students')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $student->id)
        ->assertJsonPath('data.0.memorization.total_hizbs', 12)
        ->assertJsonPath('data.0.attendance.attended', 2)
        ->assertJsonPath('data.0.attendance.total', 3)
        ->assertJsonPath('data.0.attendance.percentage', 66.7)
        ->assertJsonPath('data.0.rating', 'great')
        ->assertJsonStructure(['meta' => ['total', 'current_page'], 'links']);
});

it('searches by first then last name or the reverse', function () {
    $match = listedStudent(['first_name' => 'يوسف', 'last_name' => 'بن علي']);
    listedStudent(['first_name' => 'محمد', 'last_name' => 'سالم']);
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/students?search='.urlencode('يوسف بن'))->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $match->id);
    $this->getJson('/api/v1/students?search='.urlencode('علي يوسف'))->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $match->id);
});

it('sorts by memorization percentage', function () {
    $low = listedStudent(['last_hizb_ascending' => 2]);
    $high = listedStudent(['last_hizb_descending' => 31]);
    $mid = listedStudent(['last_hizb_ascending' => 10, 'last_hizb_descending' => 58]);
    $none = listedStudent();
    Sanctum::actingAs($this->teacher);

    expect($this->getJson('/api/v1/students?sort=memorization')->json('data.*.id'))->toBe([$high->id, $mid->id, $low->id, $none->id])
        ->and($this->getJson('/api/v1/students?sort=memorization&direction=asc')->json('data.*.id'))->toBe([$none->id, $low->id, $mid->id, $high->id]);
});

it('matches the sql memorization total with the model calculation', function (?int $ascending, ?int $descending) {
    $student = listedStudent(['last_hizb_ascending' => $ascending, 'last_hizb_descending' => $descending]);

    $sqlTotal = (int) Student::query()->whereKey($student->id)->selectRaw(Student::memorizationTotalSql().' as total')->value('total');

    expect($sqlTotal)->toBe($student->calculateDualDirectionProgress()['total']);
})->with([
    'nothing' => [null, null],
    'ascending only' => [12, null],
    'descending only' => [null, 46],
    'both, apart' => [10, 50],
    'meeting' => [30, 30],
    'crossed' => [40, 20],
    'all' => [60, 1],
]);

it('sorts by repetition and attendance', function () {
    $this->seed(AhzabAthmanSeeder::class);
    $tested = listedStudent();
    $untested = listedStudent();
    foreach ([1, 2, 2] as $number) {
        Repetition::factory()->create([
            'session_id' => $this->session->id,
            'student_id' => $tested->id,
            'hizb_id' => Hizb::where('number', $number)->value('id'),
            'tester_user_id' => $this->teacher->id,
        ]);
    }

    $always = listedStudent();
    $sometimes = listedStudent();
    recordStatuses($always, ['present', 'present', 'excused']);
    recordStatuses($sometimes, ['present', 'absent']);
    Sanctum::actingAs($this->teacher);

    $byRepetition = $this->getJson('/api/v1/students?sort=repetition');
    expect($byRepetition->json('data.0.id'))->toBe($tested->id)
        ->and($byRepetition->json('data.0.repetition.tested_hizbs'))->toBe(2);

    expect(array_slice($this->getJson('/api/v1/students?sort=attendance')->json('data.*.id'), 0, 2))
        ->toBe([$always->id, $sometimes->id]);
});

it('filters by group and validates the query', function () {
    $group = Group::factory()->forClubCategory($this->club, $this->category)->create();
    $inGroup = listedStudent(['group_id' => $group->id]);
    listedStudent();
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/students?group_id='.$group->id)->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $inGroup->id);
    $this->getJson('/api/v1/students?sort=age&direction=up&per_page=500')
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['sort', 'direction', 'per_page']);
});

it('excludes archived students from the list', function () {
    listedStudent()->delete();
    Sanctum::actingAs($this->teacher);

    $this->getJson('/api/v1/students')->assertJsonCount(0, 'data');
});
