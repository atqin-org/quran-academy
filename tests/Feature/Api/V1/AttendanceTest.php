<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Hizb;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Repetition;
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

    $this->program = Program::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
    ]);
    $this->session = ProgramSession::factory()->create([
        'program_id' => $this->program->id,
        'status' => 'scheduled',
        'is_optional' => false,
    ]);
    $this->student = Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'subscription' => 100,
        'sessions_credit' => 10,
        'memorization_direction' => 'descending',
        'last_hizb_descending' => 50,
    ]);

    Sanctum::actingAs($this->teacher);
});

function statusUrl(ProgramSession $session, Student $student): string
{
    return "/api/v1/sessions/{$session->id}/attendances/{$student->id}";
}

function memorizationUrl(ProgramSession $session, Student $student): string
{
    return statusUrl($session, $student).'/memorization';
}

it('records a status and returns the sheet student', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])
        ->assertOk()
        ->assertJsonPath('data.id', $this->student->id)
        ->assertJsonPath('data.attendance.status', 'present')
        ->assertJsonPath('data.credits.remaining', 9);

    expect($this->session->fresh()->status)->toBe('completed');
});

it('stores the reason for a late arrival', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'late_excused', 'reason' => 'ازدحام'])
        ->assertOk()
        ->assertJsonPath('data.attendance.reason', 'ازدحام');
});

it('changes a status without touching memorization', function () {
    $hizb = Hizb::where('number', 49)->first();
    Attendance::create([
        'session_id' => $this->session->id,
        'student_id' => $this->student->id,
        'status' => 'present',
        'hizb_id' => $hizb->id,
        'memorization_rating' => 'great',
        'memorization_remark' => 'ممتاز',
    ]);

    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'late_excused', 'reason' => 'تأخر'])
        ->assertOk()
        ->assertJsonPath('data.attendance.status', 'late_excused')
        ->assertJsonPath('data.attendance.hizb_id', $hizb->id)
        ->assertJsonPath('data.attendance.memorization_rating', 'great')
        ->assertJsonPath('data.attendance.memorization_remark', 'ممتاز');
});

it('deducts and refunds credits as the status changes', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'absent'])->assertOk();
    expect($this->student->fresh()->sessions_credit)->toBe(9);

    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])->assertOk();
    expect($this->student->fresh()->sessions_credit)->toBe(9);

    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'excused'])
        ->assertOk()
        ->assertJsonPath('data.credits.remaining', 10);
});

it('does not deduct credits on an optional session', function () {
    $this->session->update(['is_optional' => true]);

    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])->assertOk();

    expect($this->student->fresh()->sessions_credit)->toBe(10);
});

it('reports unlimited credits', function () {
    $this->student->forceFill(['subscription' => 0])->save();

    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])
        ->assertOk()
        ->assertJsonPath('data.credits.unlimited', true)
        ->assertJsonPath('data.credits.remaining', null);
});

it('validates the status', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'asleep'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status');

    expect(Attendance::count())->toBe(0);
});

it('rejects a student outside the session roster', function () {
    $outsider = Student::factory()->create([
        'club_id' => Club::factory(),
        'category_id' => Category::factory(),
        'subscription' => 100,
        'sessions_credit' => 10,
    ]);

    $this->putJson(statusUrl($this->session, $outsider), ['status' => 'present'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('student_id');

    expect(Attendance::count())->toBe(0)
        ->and($outsider->fresh()->sessions_credit)->toBe(10);
});

it('forbids writing to a session outside the user access scope', function () {
    $blockedProgram = Program::factory()->create(['club_id' => Club::factory(), 'category_id' => $this->category->id]);
    $blockedSession = ProgramSession::factory()->create(['program_id' => $blockedProgram->id]);

    $this->putJson(statusUrl($blockedSession, $this->student), ['status' => 'present'])->assertForbidden();
});

it('records memorization for a present student', function () {
    $hizb = Hizb::where('number', 48)->first();
    $thoman = Thoman::where('hizb_id', $hizb->id)->orderBy('number')->first();
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])->assertOk();

    $this->putJson(memorizationUrl($this->session, $this->student), [
        'hizb_id' => $hizb->id,
        'thoman_id' => $thoman->id,
        'rating' => 'not_memorized',
        'remark' => 'يحتاج مراجعة',
    ])
        ->assertOk()
        ->assertJsonPath('data.attendance.status', 'present')
        ->assertJsonPath('data.attendance.hizb_id', $hizb->id)
        ->assertJsonPath('data.attendance.thoman_id', $thoman->id)
        ->assertJsonPath('data.attendance.memorization_rating', 'not_memorized')
        ->assertJsonPath('data.memorization.last_hizb_descending', 48);

    expect($this->student->fresh()->sessions_credit)->toBe(9);
});

it('rejects memorization before a status that allows it', function (?string $status) {
    if ($status) {
        $this->putJson(statusUrl($this->session, $this->student), ['status' => $status])->assertOk();
    }

    $this->putJson(memorizationUrl($this->session, $this->student), [
        'hizb_id' => Hizb::where('number', 48)->value('id'),
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status');
})->with(['no status yet' => null, 'absent' => 'absent', 'excused' => 'excused']);

it('rejects a thoman from another hizb', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])->assertOk();
    $otherHizbThoman = Thoman::where('hizb_id', Hizb::where('number', 40)->value('id'))->first();

    $this->putJson(memorizationUrl($this->session, $this->student), [
        'hizb_id' => Hizb::where('number', 48)->value('id'),
        'thoman_id' => $otherHizbThoman->id,
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('thoman_id');
});

it('validates the memorization payload', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])->assertOk();

    $this->putJson(memorizationUrl($this->session, $this->student), ['rating' => 'excellent'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['hizb_id', 'rating']);
});

it('clears a status recorded by mistake and gives the credit back', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])
        ->assertOk()
        ->assertJsonPath('data.credits.remaining', 9);

    $this->deleteJson(statusUrl($this->session, $this->student))
        ->assertOk()
        ->assertJsonPath('data.id', $this->student->id)
        ->assertJsonPath('data.attendance', null)
        ->assertJsonPath('data.credits.remaining', 10);

    $this->assertDatabaseMissing('attendances', ['session_id' => $this->session->id, 'student_id' => $this->student->id]);
});

it('gives nothing back when the cleared status took no credit', function (array $session, string $status) {
    $this->session->update($session);
    $this->putJson(statusUrl($this->session, $this->student), ['status' => $status])->assertOk();

    $this->deleteJson(statusUrl($this->session, $this->student))->assertOk();

    expect($this->student->fresh()->sessions_credit)->toBe(10);
})->with([
    'excused absence' => [[], 'excused'],
    'optional session' => [['is_optional' => true], 'present'],
]);

it('clears nothing for a student with no status', function () {
    $this->deleteJson(statusUrl($this->session, $this->student))
        ->assertOk()
        ->assertJsonPath('data.attendance', null)
        ->assertJsonPath('data.credits.remaining', 10);
});

it('refuses to clear a status once memorization is recorded', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])->assertOk();
    $this->putJson(memorizationUrl($this->session, $this->student), [
        'hizb_id' => Hizb::where('number', 49)->value('id'),
        'rating' => 'great',
    ])->assertOk();

    $this->deleteJson(statusUrl($this->session, $this->student))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status');

    $this->assertDatabaseHas('attendances', ['session_id' => $this->session->id, 'student_id' => $this->student->id, 'status' => 'present']);
    expect($this->student->fresh()->sessions_credit)->toBe(9);
});

it('refuses to clear a status once repetition is recorded', function () {
    $this->putJson(statusUrl($this->session, $this->student), ['status' => 'present'])->assertOk();
    Repetition::factory()->create([
        'session_id' => $this->session->id,
        'student_id' => $this->student->id,
        'hizb_id' => Hizb::where('number', 55)->value('id'),
        'tester_user_id' => $this->teacher->id,
    ]);

    $this->deleteJson(statusUrl($this->session, $this->student))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status');
});

it('forbids clearing a status outside the user access scope', function () {
    $outsider = User::factory()->create(['role' => 'teacher']);
    Sanctum::actingAs($outsider);

    $this->deleteJson(statusUrl($this->session, $this->student))->assertForbidden();
});
