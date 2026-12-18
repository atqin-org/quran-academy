<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Group;
use App\Models\Hizb;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\AhzabAthmanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/**
 * Helper to create an admin user attached to a club (for session access authorization).
 */
function createAdminWithClub(Club $club): User
{
    $user = User::factory()->create(['role' => 'admin']);

    return $user;
}

it('can view attendance page for a session', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'status' => 'scheduled',
    ]);

    Student::factory()->count(3)->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $response = $this->actingAs($user)->get(route('sessions.attendance', $session));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('Dashboard/Sessions/Attendance')
        ->has('session')
        ->has('program')
        ->has('students')
    );
});

it('can record single student attendance', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'is_optional' => false,
    ]);

    $student = Student::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'subscription' => 100,
        'sessions_credit' => 10,
    ]);

    $response = $this->actingAs($user)->post(route('sessions.recordAttendance', $session), [
        'student_id' => $student->id,
        'status' => 'present',
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    $this->assertDatabaseHas('attendances', [
        'session_id' => $session->id,
        'student_id' => $student->id,
        'status' => 'present',
    ]);
});

it('can record bulk attendance', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'is_optional' => false,
    ]);

    $students = Student::factory()->count(3)->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'subscription' => 100,
        'sessions_credit' => 10,
    ]);

    $attendanceData = $students->map(fn ($student) => [
        'student_id' => $student->id,
        'status' => 'present',
        'hizb_id' => null,
        'thoman_id' => null,
        'reason' => null,
    ])->toArray();

    $response = $this->actingAs($user)->post(route('sessions.recordAttendanceBulk', $session), [
        'attendance' => $attendanceData,
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    foreach ($students as $student) {
        $this->assertDatabaseHas('attendances', [
            'session_id' => $session->id,
            'student_id' => $student->id,
            'status' => 'present',
        ]);
    }
});

it('recording attendance validates status values', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
    ]);

    $student = Student::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $response = $this->actingAs($user)->post(route('sessions.recordAttendance', $session), [
        'student_id' => $student->id,
        'status' => 'invalid_status',
    ]);

    // Should redirect with error (validation failure caught by try/catch)
    $response->assertRedirect();

    // No attendance should be recorded
    $this->assertDatabaseMissing('attendances', [
        'session_id' => $session->id,
        'student_id' => $student->id,
    ]);
});

it('can create a manual session for a program', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $sessionDate = now()->addDay()->toDateString();

    $response = $this->actingAs($user)->post(route('programs.sessions.store', $program), [
        'session_date' => $sessionDate,
        'start_time' => '09:00',
        'end_time' => '11:00',
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    $this->assertDatabaseHas('program_sessions', [
        'program_id' => $program->id,
        'session_date' => $sessionDate,
        'status' => 'scheduled',
    ]);
});

it('can update session date and time', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
    ]);

    $newDate = now()->addDays(5)->toDateString();

    $response = $this->actingAs($user)->post(route('sessions.update', $session), [
        'session_date' => $newDate,
        'start_time' => '14:00',
        'end_time' => '16:00',
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    $session->refresh();
    expect($session->session_date->toDateString())->toBe($newDate);
});

it('can cancel a session', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'status' => 'scheduled',
    ]);

    $response = $this->actingAs($user)->post(route('sessions.cancel', $session));

    $response->assertRedirect();
    $response->assertSessionHas('success');

    $session->refresh();
    expect($session->status)->toBe('canceled');
});

it('can toggle session optional status', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'is_optional' => false,
    ]);

    $response = $this->actingAs($user)->put(route('sessions.toggleOptional', $session), [
        'is_optional' => true,
    ]);

    $response->assertRedirect();

    $session->refresh();
    expect($session->is_optional)->toBeTrue();
});

it('attendance page excludes archived students without attendance records', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $group = Group::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'group_id' => $group->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'status' => 'scheduled',
    ]);

    // Create 3 active students in the group
    Student::factory()->count(3)->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'group_id' => $group->id,
    ]);

    // Create 2 archived students in the same group (should NOT appear)
    $archived = Student::factory()->count(2)->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'group_id' => $group->id,
    ]);
    $archived->each->delete();

    $response = $this->actingAs($user)->get(route('sessions.attendance', $session));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->has('students', 3)
    );
});

it('attendance page includes archived students that have existing attendance records', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $group = Group::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'group_id' => $group->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'status' => 'scheduled',
    ]);

    // Create 3 active students in the group
    Student::factory()->count(3)->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'group_id' => $group->id,
    ]);

    // Create an archived student with an existing attendance record (SHOULD appear)
    $archivedWithAttendance = Student::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'group_id' => $group->id,
    ]);
    Attendance::create([
        'session_id' => $session->id,
        'student_id' => $archivedWithAttendance->id,
        'status' => 'present',
    ]);
    $archivedWithAttendance->delete();

    $response = $this->actingAs($user)->get(route('sessions.attendance', $session));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->has('students', 4) // 3 active + 1 archived with attendance
    );
});

it('toggling optional adjusts credits for present students', function () {
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create([
        'program_id' => $program->id,
        'is_optional' => false,
    ]);

    $student = Student::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'subscription' => 100,
        'sessions_credit' => 8,
    ]);

    // Record attendance as present (this will deduct a credit)
    Attendance::create([
        'session_id' => $session->id,
        'student_id' => $student->id,
        'status' => 'present',
    ]);

    // Toggle to optional - should refund the credit
    $this->actingAs($user)->put(route('sessions.toggleOptional', $session), [
        'is_optional' => true,
    ]);

    $student->refresh();
    expect($student->sessions_credit)->toBe(9);

    $session->refresh();
    expect($session->is_optional)->toBeTrue();
});

/**
 * @return array{user:User, session:ProgramSession, student:Student, club:Club, category:Category}
 */
function attendanceScenario(array $sessionAttributes = []): array
{
    $club = Club::factory()->create();
    $category = Category::factory()->create();
    $user = createAdminWithClub($club);

    $program = Program::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
    ]);

    $session = ProgramSession::factory()->create(array_merge([
        'program_id' => $program->id,
        'status' => 'scheduled',
        'is_optional' => false,
    ], $sessionAttributes));

    $student = Student::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'subscription' => 100,
        'sessions_credit' => 10,
        'memorization_direction' => 'descending',
        'last_hizb_descending' => 50,
    ]);

    return compact('user', 'session', 'student', 'club', 'category');
}

it('does not mark the session completed when the attendance page is opened', function () {
    ['user' => $user, 'session' => $session] = attendanceScenario();

    $this->actingAs($user)->get(route('sessions.attendance', $session))->assertOk();

    expect($session->fresh()->status)->toBe('scheduled');
});

it('marks the session completed on the first attendance write', function () {
    ['user' => $user, 'session' => $session, 'student' => $student] = attendanceScenario();

    $this->actingAs($user)->post(route('sessions.recordAttendance', $session), [
        'student_id' => $student->id,
        'status' => 'absent',
    ])->assertSessionHas('success');

    expect($session->fresh()->status)->toBe('completed');
});

it('leaves a canceled session canceled when attendance is written', function () {
    ['user' => $user, 'session' => $session, 'student' => $student] = attendanceScenario(['status' => 'canceled']);

    $this->actingAs($user)->post(route('sessions.recordAttendance', $session), [
        'student_id' => $student->id,
        'status' => 'present',
    ]);

    expect($session->fresh()->status)->toBe('canceled');
});

it('clears a saved status in a bulk save and gives the credit back', function () {
    ['user' => $user, 'session' => $session, 'student' => $student] = attendanceScenario();

    $this->actingAs($user)->post(route('sessions.recordAttendanceBulk', $session), [
        'attendance' => [['student_id' => $student->id, 'status' => 'present']],
    ])->assertSessionHas('success');
    expect($student->fresh()->sessions_credit)->toBe(9);

    $this->actingAs($user)->post(route('sessions.recordAttendanceBulk', $session), [
        'attendance' => [['student_id' => $student->id, 'status' => '', 'clear' => true]],
    ])->assertSessionHas('success');

    $this->assertDatabaseMissing('attendances', ['session_id' => $session->id, 'student_id' => $student->id]);
    expect($student->fresh()->sessions_credit)->toBe(10);
});

it('leaves a saved status alone when a bulk save sends no status without asking to clear', function () {
    ['user' => $user, 'session' => $session, 'student' => $student] = attendanceScenario();
    Attendance::create(['session_id' => $session->id, 'student_id' => $student->id, 'status' => 'absent']);

    $this->actingAs($user)->post(route('sessions.recordAttendanceBulk', $session), [
        'attendance' => [['student_id' => $student->id, 'status' => '']],
    ])->assertSessionHas('success');

    $this->assertDatabaseHas('attendances', ['session_id' => $session->id, 'student_id' => $student->id, 'status' => 'absent']);
});

it('does not clear a status in a bulk save once memorization is recorded', function () {
    ['user' => $user, 'session' => $session, 'student' => $student] = attendanceScenario();
    Attendance::create([
        'session_id' => $session->id,
        'student_id' => $student->id,
        'status' => 'present',
        'memorization_rating' => 'great',
    ]);

    $this->actingAs($user)->post(route('sessions.recordAttendanceBulk', $session), [
        'attendance' => [['student_id' => $student->id, 'status' => '', 'clear' => true]],
    ])->assertSessionHas('error', 'لا يمكن إلغاء الحالة بعد تسجيل الحفظ أو التكرار. غيّر الحالة بدلًا من ذلك.');

    $this->assertDatabaseHas('attendances', ['session_id' => $session->id, 'student_id' => $student->id, 'status' => 'present']);
});

it('keeps the memorization rating when bulk save omits memorization fields', function () {
    ['user' => $user, 'session' => $session, 'student' => $student] = attendanceScenario();

    Attendance::create([
        'session_id' => $session->id,
        'student_id' => $student->id,
        'status' => 'present',
        'memorization_rating' => 'great',
        'memorization_remark' => 'ممتاز',
    ]);

    $this->actingAs($user)->post(route('sessions.recordAttendanceBulk', $session), [
        'attendance' => [[
            'student_id' => $student->id,
            'status' => 'present',
            'hizb_id' => null,
            'thoman_id' => null,
            'reason' => null,
        ]],
    ])->assertSessionHas('success');

    $attendance = $session->attendances()->where('student_id', $student->id)->first();
    expect($attendance->memorization_rating)->toBe('great')
        ->and($attendance->memorization_remark)->toBe('ممتاز');
});

it('rejects attendance for a student outside the session roster', function (string $routeName) {
    ['user' => $user, 'session' => $session] = attendanceScenario();
    $outsider = Student::factory()->create([
        'club_id' => Club::factory(),
        'category_id' => Category::factory(),
        'subscription' => 100,
        'sessions_credit' => 10,
    ]);

    $payload = $routeName === 'sessions.recordAttendance'
        ? ['student_id' => $outsider->id, 'status' => 'present']
        : ['attendance' => [['student_id' => $outsider->id, 'status' => 'present']]];

    $this->actingAs($user)->post(route($routeName, $session), $payload)->assertSessionHas('error');

    expect($session->attendances()->count())->toBe(0)
        ->and($outsider->fresh()->sessions_credit)->toBe(10);
})->with(['sessions.recordAttendance', 'sessions.recordAttendanceBulk']);

it('advances the memorized envelope for late_excused students too', function () {
    ['user' => $user, 'session' => $session, 'student' => $student] = attendanceScenario();
    $this->seed(AhzabAthmanSeeder::class);
    $hizb = Hizb::where('number', 48)->first();

    $this->actingAs($user)->post(route('sessions.recordAttendanceBulk', $session), [
        'attendance' => [[
            'student_id' => $student->id,
            'status' => 'late_excused',
            'hizb_id' => $hizb->id,
            'reason' => 'ازدحام',
        ]],
    ])->assertSessionHas('success');

    expect($student->fresh()->last_hizb_descending)->toBe(48);
});
