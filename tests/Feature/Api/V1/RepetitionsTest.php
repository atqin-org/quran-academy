<?php

use App\Models\Category;
use App\Models\Club;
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
    $this->seed(AhzabAthmanSeeder::class);

    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->teacher->clubs()->attach($this->club);

    $program = Program::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
    ]);
    $this->session = ProgramSession::factory()->create(['program_id' => $program->id, 'status' => 'scheduled']);
    $this->student = Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'last_hizb_ascending' => 5,
        'last_hizb_descending' => 56,
        'memorization_direction' => 'descending',
    ]);

    Sanctum::actingAs($this->teacher);
});

function repetitionsUrl(ProgramSession $session, Student $student): string
{
    return "/api/v1/sessions/{$session->id}/students/{$student->id}/repetitions";
}

function sectionFor(int $hizbNumber, array $overrides = []): array
{
    return array_merge([
        'hizb_id' => Hizb::where('number', $hizbNumber)->value('id'),
        'tester_user_id' => test()->teacher->id,
        'tester_student_id' => null,
        'overall_rating' => 'good',
        'remark' => null,
        'thumns' => [],
    ], $overrides);
}

it('saves sections with thumns and returns the sheet student', function () {
    $hizb = Hizb::where('number', 3)->first();
    $athman = Thoman::where('hizb_id', $hizb->id)->orderBy('number')->get();

    $this->putJson(repetitionsUrl($this->session, $this->student), [
        'sections' => [sectionFor(3, [
            'thumns' => [
                ['thoman_id' => $athman[0]->id, 'result' => 'good'],
                ['thoman_id' => $athman[1]->id, 'result' => 'bad', 'mistakes_count' => 1, 'note' => 'نسيان آية 12'],
            ],
        ])],
    ])
        ->assertOk()
        ->assertJsonPath('data.id', $this->student->id)
        ->assertJsonCount(1, 'data.repetitions')
        ->assertJsonPath('data.repetitions.0.hizb_number', 3)
        ->assertJsonPath('data.repetitions.0.thumns.1.result', 'bad')
        ->assertJsonPath('data.repetitions.0.thumns.1.mistakes_count', 1)
        ->assertJsonPath('data.repetition.tested_hizbs', 1);

    expect(RepetitionThumn::count())->toBe(2);
});

it('replaces earlier sections and clears them with an empty list', function () {
    $this->putJson(repetitionsUrl($this->session, $this->student), ['sections' => [sectionFor(3), sectionFor(58)]])
        ->assertOk()
        ->assertJsonCount(2, 'data.repetitions');

    $this->putJson(repetitionsUrl($this->session, $this->student), ['sections' => [sectionFor(4)]])
        ->assertOk()
        ->assertJsonCount(1, 'data.repetitions');

    $this->putJson(repetitionsUrl($this->session, $this->student), ['sections' => []])
        ->assertOk()
        ->assertJsonCount(0, 'data.repetitions');

    expect(Repetition::count())->toBe(0);
});

it('accepts a classmate on the roster as listener', function () {
    $classmate = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);

    $this->putJson(repetitionsUrl($this->session, $this->student), [
        'sections' => [sectionFor(3, ['tester_user_id' => null, 'tester_student_id' => $classmate->id])],
    ])
        ->assertOk()
        ->assertJsonPath('data.repetitions.0.tester_student_id', $classmate->id);
});

it('rejects the student as their own listener', function () {
    $this->putJson(repetitionsUrl($this->session, $this->student), [
        'sections' => [sectionFor(3, ['tester_user_id' => null, 'tester_student_id' => $this->student->id])],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sections.0.tester_student_id');
});

it('rejects a listener outside the roster', function () {
    $outsider = Student::factory()->create(['club_id' => Club::factory(), 'category_id' => Category::factory()]);

    $this->putJson(repetitionsUrl($this->session, $this->student), [
        'sections' => [sectionFor(3, ['tester_user_id' => null, 'tester_student_id' => $outsider->id])],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sections.0.tester_student_id');
});

it('requires a listener', function () {
    $this->putJson(repetitionsUrl($this->session, $this->student), [
        'sections' => [sectionFor(3, ['tester_user_id' => null])],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['sections.0.tester_user_id', 'sections.0.tester_student_id']);
});

it('rejects a hizb outside the memorized envelope', function () {
    $this->putJson(repetitionsUrl($this->session, $this->student), ['sections' => [sectionFor(20)]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sections.0.hizb_id');

    expect(Repetition::count())->toBe(0);
});

it('rejects a thumn from another hizb', function () {
    $foreignThoman = Thoman::where('hizb_id', Hizb::where('number', 4)->value('id'))->first();

    $this->putJson(repetitionsUrl($this->session, $this->student), [
        'sections' => [sectionFor(3, ['thumns' => [['thoman_id' => $foreignThoman->id, 'result' => 'good']]])],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sections.0.thumns.0.thoman_id');
});

it('rejects the 4-value app rating scale', function () {
    $this->putJson(repetitionsUrl($this->session, $this->student), [
        'sections' => [sectionFor(3, ['overall_rating' => 'excellent'])],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sections.0.overall_rating');
});

it('rejects a student outside the roster', function () {
    $outsider = Student::factory()->create([
        'club_id' => Club::factory(),
        'category_id' => Category::factory(),
        'last_hizb_ascending' => 5,
    ]);

    $this->putJson(repetitionsUrl($this->session, $outsider), ['sections' => [sectionFor(3)]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('student_id');
});
