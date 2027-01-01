<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\ClubCategorySession;
use App\Models\Group;
use App\Models\Hizb;
use App\Models\Payment;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\RepetitionThumn;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\AhzabAthmanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Spatie\Activitylog\Models\Activity;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(AhzabAthmanSeeder::class);
    $this->admin = User::factory()->create(['role' => 'admin']);
    $this->club = Club::factory()->create();
    $this->otherClub = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->otherCategory = Category::factory()->create();

    $this->student = fn (array $attributes = []): Student => Student::factory()->create(array_merge([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => null,
        'subscription' => 1000,
        'sessions_credit' => 10,
        'last_hizb_ascending' => 12,
        'last_hizb_descending' => null,
        'ahzab_up' => 0,
        'ahzab_down' => 0,
    ], $attributes));

    $program = Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'group_id' => null]);
    $this->session = fn (string $date, bool $optional = false): ProgramSession => ProgramSession::factory()->create([
        'program_id' => $program->id,
        'session_date' => $date,
        'status' => 'completed',
        'is_optional' => $optional,
    ]);

    /** One attendance with memorization, and one repetition with a thumn, for a student in a session. */
    $this->record = function (Student $student, ProgramSession $session, string $status = 'present'): Attendance {
        $hizb = Hizb::query()->with('athman')->first();
        $attendance = Attendance::factory()->create([
            'session_id' => $session->id,
            'student_id' => $student->id,
            'status' => $status,
            'hizb_id' => $hizb->id,
            'thoman_id' => $hizb->athman->first()->id,
            'memorization_rating' => 'good',
            'memorization_remark' => 'ملاحظة',
        ]);
        $repetition = Repetition::factory()->create(['session_id' => $session->id, 'student_id' => $student->id, 'hizb_id' => $hizb->id, 'tester_user_id' => $this->admin->id]);
        RepetitionThumn::create(['repetition_id' => $repetition->id, 'thoman_id' => $hizb->athman->first()->id, 'result' => 'good']);

        return $attendance;
    };

    $this->reset = fn (array $scope, array $options, array $extra = []) => $this->actingAs($this->admin)->postJson(
        route('admin.dataReset.apply'),
        ['scope' => $scope, 'options' => $options, 'confirmation' => 'تصفير', 'backup' => false] + $extra,
    );
    $this->preview = fn (array $scope, array $options) => $this->actingAs($this->admin)->postJson(
        route('admin.dataReset.preview'),
        ['scope' => $scope, 'options' => $options],
    );
});

it('shows the page to admins only', function (string $role) {
    $this->actingAs(User::factory()->create(['role' => $role]))->get(route('admin.dataReset.index'))->assertForbidden();
})->with(['moderator', 'staff', 'teacher']);

it('refuses every action to non-admins', function (string $method, string $route) {
    $user = User::factory()->create(['role' => 'moderator']);
    $user->clubs()->attach($this->club);

    $this->actingAs($user)->json($method, route($route), [
        'scope' => ['club_id' => $this->club->id],
        'options' => ['repetitions' => true],
        'confirmation' => 'تصفير',
        'credits' => [['id' => 1, 'credit' => 3]],
    ])->assertForbidden();
})->with([
    'preview' => ['POST', 'admin.dataReset.preview'],
    'apply' => ['POST', 'admin.dataReset.apply'],
    'students' => ['GET', 'admin.dataReset.students'],
    'credits' => ['PUT', 'admin.dataReset.credits'],
]);

it('opens with the clubs, the categories and a preselected student', function () {
    $student = ($this->student)(['first_name' => 'إلياس', 'last_name' => 'بوزيان']);

    $this->actingAs($this->admin)->get(route('admin.dataReset.index', ['student' => $student->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Dashboard/System/DataReset')
            ->has('clubs', 2)
            ->where('confirmation', 'تصفير')
            ->where('preselected.id', $student->id)
            ->where('preselected.name', 'إلياس بوزيان'));
});

it('deletes only the repetitions of one student', function () {
    $one = ($this->student)();
    $other = ($this->student)();
    $session = ($this->session)('2026-11-02');
    ($this->record)($one, $session);
    ($this->record)($other, $session);

    ($this->reset)(['student_ids' => [$one->id]], ['repetitions' => true])
        ->assertOk()
        ->assertJsonPath('report.students', 1)
        ->assertJsonPath('report.repetitions', 1)
        ->assertJsonPath('report.attendance', 0);

    expect(Repetition::where('student_id', $one->id)->count())->toBe(0)
        ->and(Repetition::where('student_id', $other->id)->count())->toBe(1)
        ->and(RepetitionThumn::count())->toBe(1)
        ->and(Attendance::count())->toBe(2)
        ->and(Attendance::where('student_id', $one->id)->value('memorization_rating'))->toBe('good')
        ->and($one->fresh()->sessions_credit)->toBe(10);
});

it('clears recorded memorization and keeps the attendance', function () {
    $student = ($this->student)();
    ($this->record)($student, ($this->session)('2026-11-02'));

    ($this->reset)(['club_id' => $this->club->id], ['memorization_records' => true])
        ->assertOk()
        ->assertJsonPath('report.memorization_records', 1);

    $attendance = Attendance::sole();
    expect($attendance->status)->toBe('present')
        ->and($attendance->hizb_id)->toBeNull()
        ->and($attendance->thoman_id)->toBeNull()
        ->and($attendance->memorization_rating)->toBeNull()
        ->and($attendance->memorization_remark)->toBeNull()
        ->and($student->fresh()->last_hizb_ascending)->toBe(12)
        ->and(Repetition::count())->toBe(1);
});

it('puts students back to not started without touching what sessions recorded', function () {
    $student = ($this->student)(['last_hizb_ascending' => 12, 'last_hizb_descending' => 50, 'ahzab_up' => 3, 'ahzab_down' => 2]);
    ($this->record)($student, ($this->session)('2026-11-02'));

    ($this->reset)(['club_id' => $this->club->id], ['memorization_position' => true])
        ->assertOk()
        ->assertJsonPath('report.memorization_position', 1)
        ->assertJsonPath('report.memorization_records', 0);

    $fresh = $student->fresh();
    expect($fresh->last_hizb_ascending)->toBeNull()
        ->and($fresh->last_hizb_descending)->toBeNull()
        ->and((int) $fresh->ahzab_up)->toBe(0)
        ->and((int) $fresh->ahzab_down)->toBe(0)
        ->and(Attendance::sole()->memorization_rating)->toBe('good');
});

it('deletes attendance with what was recited in it and gives the sessions back', function () {
    $student = ($this->student)(['sessions_credit' => 4]);
    $unlimited = ($this->student)(['subscription' => 0, 'sessions_credit' => 0]);
    ($this->record)($student, ($this->session)('2026-11-02'));
    ($this->record)($student, ($this->session)('2026-11-03'), 'excused');
    ($this->record)($student, ($this->session)('2026-11-04', optional: true));
    ($this->record)($unlimited, ($this->session)('2026-11-05'));

    ($this->reset)(['club_id' => $this->club->id], ['attendance' => true])
        ->assertOk()
        ->assertJsonPath('report.attendance', 4)
        ->assertJsonPath('report.repetitions', 4)
        ->assertJsonPath('report.credits_refunded', 1);

    expect(Attendance::count())->toBe(0)
        ->and(Repetition::count())->toBe(0)
        ->and(RepetitionThumn::count())->toBe(0)
        ->and($student->fresh()->sessions_credit)->toBe(5)
        ->and($unlimited->fresh()->sessions_credit)->toBe(0)
        ->and(ProgramSession::where('status', 'completed')->count())->toBe(4)
        ->and(Student::count())->toBe(2);
});

it('keeps the balances when asked not to give the sessions back', function () {
    $student = ($this->student)(['sessions_credit' => 4]);
    ($this->record)($student, ($this->session)('2026-11-02'));

    ($this->reset)(['club_id' => $this->club->id], ['attendance' => true, 'refund_credits' => false])
        ->assertOk()
        ->assertJsonPath('report.credits_refunded', 0);

    expect(Attendance::count())->toBe(0)->and($student->fresh()->sessions_credit)->toBe(4);
});

it('limits attendance, memorization and repetitions to the sessions between two dates', function () {
    $student = ($this->student)();
    $before = ($this->record)($student, ($this->session)('2026-10-20'));
    $inside = ($this->record)($student, ($this->session)('2026-11-10'));
    $after = ($this->record)($student, ($this->session)('2026-12-05'));

    ($this->reset)(
        ['club_id' => $this->club->id],
        ['memorization_records' => true, 'repetitions' => true, 'from' => '2026-11-01', 'to' => '2026-11-30'],
    )->assertOk()->assertJsonPath('report.memorization_records', 1)->assertJsonPath('report.repetitions', 1);

    expect($before->fresh()->memorization_rating)->toBe('good')
        ->and($inside->fresh()->memorization_rating)->toBeNull()
        ->and($after->fresh()->memorization_rating)->toBe('good')
        ->and(Repetition::pluck('session_id')->sort()->values()->all())
        ->toBe(collect([$before->session_id, $after->session_id])->sort()->values()->all());
});

it('reaches exactly the students of the scope', function (string $scope) {
    $group = Group::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'name' => 'أ']);
    $inGroup = ($this->student)(['group_id' => $group->id]);
    $sameCategory = ($this->student)();
    $otherCategory = ($this->student)(['category_id' => $this->otherCategory->id]);
    $otherClub = ($this->student)(['club_id' => $this->otherClub->id]);
    $archived = ($this->student)();
    $archived->delete();

    $expected = [
        'one student' => [['student_ids' => [$sameCategory->id]], [$sameCategory]],
        'two students' => [['student_ids' => [$inGroup->id, $otherClub->id]], [$inGroup, $otherClub]],
        'group' => [['club_id' => $this->club->id, 'category_id' => $this->category->id, 'group_id' => $group->id], [$inGroup]],
        'category' => [['club_id' => $this->club->id, 'category_id' => $this->category->id], [$inGroup, $sameCategory, $archived]],
        'club' => [['club_id' => $this->club->id], [$inGroup, $sameCategory, $otherCategory, $archived]],
        'everyone' => [['all' => true], [$inGroup, $sameCategory, $otherCategory, $otherClub, $archived]],
    ][$scope];

    ($this->reset)($expected[0], ['memorization_position' => true])
        ->assertOk()
        ->assertJsonPath('report.students', count($expected[1]));

    $reset = Student::withTrashed()->whereNull('last_hizb_ascending')->pluck('id')->sort()->values()->all();
    expect($reset)->toBe(collect($expected[1])->pluck('id')->sort()->values()->all());
})->with(['one student', 'two students', 'group', 'category', 'club', 'everyone']);

it('sets balances to zero or to a typed number, leaving unlimited students alone', function (string $mode, ?int $value, int $expected) {
    $student = ($this->student)(['sessions_credit' => 7]);
    $unlimited = ($this->student)(['subscription' => 0, 'sessions_credit' => 0]);

    ($this->reset)(['club_id' => $this->club->id], ['credits' => $mode, 'credits_value' => $value])
        ->assertOk()
        ->assertJsonCount(1, 'report.credits')
        ->assertJsonPath('report.credits.0.before', 7)
        ->assertJsonPath('report.credits.0.after', $expected);

    expect($student->fresh()->sessions_credit)->toBe($expected)
        ->and($unlimited->fresh()->sessions_credit)->toBe(0);
})->with([
    'zero' => ['zero', null, 0],
    'a number' => ['value', 24, 24],
    'a debt' => ['value', -3, -3],
]);

it('recalculates balances from the months paid, the sessions per month and the sessions used', function () {
    ClubCategorySession::create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'sessions_per_month' => 8]);
    $student = ($this->student)(['sessions_credit' => 99]);
    foreach ([['2026-09-01 00:00:00', '2026-11-01 00:00:00'], ['2026-11-01 00:00:00', '2026-12-01 00:00:00']] as [$start, $end]) {
        Payment::create(['type' => 'sub', 'value' => 1000, 'status' => 'in_time', 'start_at' => $start, 'end_at' => $end, 'user_id' => $this->admin->id, 'student_id' => $student->id]);
    }
    Payment::create(['type' => 'ins', 'value' => 300, 'status' => 'in_time', 'start_at' => '2026-09-01 00:00:00', 'end_at' => '2027-09-30 00:00:00', 'user_id' => $this->admin->id, 'student_id' => $student->id]);
    ($this->record)($student, ($this->session)('2026-11-02'));
    ($this->record)($student, ($this->session)('2026-11-03'), 'absent');
    ($this->record)($student, ($this->session)('2026-11-04'), 'excused');
    ($this->record)($student, ($this->session)('2026-11-05', optional: true));

    // 3 months × 8 sessions − 2 used (excused and optional sessions use none).
    ($this->reset)(['student_ids' => [$student->id]], ['credits' => 'recalculate'])
        ->assertOk()
        ->assertJsonPath('report.credits.0.after', 22);

    expect($student->fresh()->sessions_credit)->toBe(22)->and(Payment::count())->toBe(3);
});

it('recalculates after the attendance it deletes in the same run', function () {
    ClubCategorySession::create(['club_id' => $this->club->id, 'category_id' => $this->category->id, 'sessions_per_month' => 8]);
    $student = ($this->student)(['sessions_credit' => 5]);
    Payment::create(['type' => 'sub', 'value' => 1000, 'status' => 'in_time', 'start_at' => '2026-09-01 00:00:00', 'end_at' => '2026-10-01 00:00:00', 'user_id' => $this->admin->id, 'student_id' => $student->id]);
    ($this->record)($student, ($this->session)('2026-11-02'));

    ($this->reset)(['student_ids' => [$student->id]], ['attendance' => true, 'credits' => 'recalculate'])->assertOk();

    expect($student->fresh()->sessions_credit)->toBe(8);
});

it('previews exactly what a reset then does, without changing anything', function () {
    $student = ($this->student)(['sessions_credit' => 4]);
    ($this->record)($student, ($this->session)('2026-11-02'));
    $scope = ['club_id' => $this->club->id];
    $options = ['attendance' => true, 'memorization_position' => true, 'credits' => 'zero'];

    $preview = ($this->preview)($scope, $options)->assertOk()->json();

    expect($preview['attendance'])->toBe(1)
        ->and($preview['credits'][0])->toMatchArray(['before' => 5, 'after' => 0])
        ->and(Attendance::count())->toBe(1)
        ->and(Repetition::count())->toBe(1)
        ->and($student->fresh()->sessions_credit)->toBe(4)
        ->and($student->fresh()->last_hizb_ascending)->toBe(12)
        ->and(Activity::where('log_name', 'data_reset')->count())->toBe(0);

    $applied = ($this->reset)($scope, $options)->assertOk()->json('report');

    expect($applied)->toBe($preview);
});

it('writes who reset what to the activity log', function () {
    ($this->record)(($this->student)(), ($this->session)('2026-11-02'));

    ($this->reset)(['club_id' => $this->club->id], ['repetitions' => true])->assertOk();

    $log = Activity::where('log_name', 'data_reset')->sole();
    expect($log->causer_id)->toBe($this->admin->id)
        ->and($log->properties['scope']['club_id'])->toBe($this->club->id)
        ->and($log->properties['result']['repetitions'])->toBe(1);
});

it('refuses a reset that is not confirmed, names nobody, or chooses nothing', function (array $body, string $field) {
    ($this->record)(($this->student)(), ($this->session)('2026-11-02'));

    $this->actingAs($this->admin)->postJson(route('admin.dataReset.apply'), $body + ['backup' => false])
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    expect(Repetition::count())->toBe(1)->and(Attendance::count())->toBe(1);
})->with([
    'no confirmation' => [['scope' => ['all' => true], 'options' => ['repetitions' => true]], 'confirmation'],
    'wrong confirmation' => [['scope' => ['all' => true], 'options' => ['repetitions' => true], 'confirmation' => 'نعم'], 'confirmation'],
    'nobody chosen' => [['scope' => ['all' => false], 'options' => ['repetitions' => true], 'confirmation' => 'تصفير'], 'scope'],
    'nothing chosen' => [['scope' => ['all' => true], 'options' => ['refund_credits' => true], 'confirmation' => 'تصفير'], 'options'],
    'number missing' => [['scope' => ['all' => true], 'options' => ['credits' => 'value'], 'confirmation' => 'تصفير'], 'options.credits_value'],
    'dates reversed' => [['scope' => ['all' => true], 'options' => ['repetitions' => true, 'from' => '2026-12-01', 'to' => '2026-11-01'], 'confirmation' => 'تصفير'], 'options.to'],
]);

it('resets nothing when the backup it was asked to make first fails', function () {
    Storage::fake('local');
    config(['database.connections.sqlite.database' => sys_get_temp_dir().'/athar-missing-database.sqlite']);
    ($this->record)(($this->student)(), ($this->session)('2026-11-02'));

    $response = $this->actingAs($this->admin)->postJson(route('admin.dataReset.apply'), [
        'scope' => ['all' => true],
        'options' => ['repetitions' => true],
        'confirmation' => 'تصفير',
        'backup' => true,
    ])->assertServerError();

    expect($response->json('message'))->toContain('لم يُصحَّح شيء')
        ->and(Repetition::count())->toBe(1);
});

it('lists the students of a class, or those matching a name, with their balances', function () {
    $first = ($this->student)(['first_name' => 'إلياس', 'last_name' => 'بوزيان', 'sessions_credit' => 6]);
    ($this->student)(['first_name' => 'مريم', 'last_name' => 'حداد']);
    ($this->student)(['first_name' => 'يوسف', 'last_name' => 'قاسم', 'club_id' => $this->otherClub->id]);

    $this->actingAs($this->admin)->getJson(route('admin.dataReset.students', ['club_id' => $this->club->id]))
        ->assertOk()
        ->assertJsonPath('total', 2)
        ->assertJsonPath('students.0.id', $first->id)
        ->assertJsonPath('students.0.sessions_credit', 6)
        ->assertJsonPath('students.0.unlimited', false);

    $this->actingAs($this->admin)->getJson(route('admin.dataReset.students', ['search' => 'يوسف']))
        ->assertOk()
        ->assertJsonPath('total', 1)
        ->assertJsonPath('students.0.name', 'يوسف قاسم');

    $this->actingAs($this->admin)->getJson(route('admin.dataReset.students'))->assertOk()->assertJsonPath('total', 0);
});

it('saves balances typed one by one', function () {
    $first = ($this->student)(['sessions_credit' => 2]);
    $second = ($this->student)(['sessions_credit' => 9]);
    $same = ($this->student)(['sessions_credit' => 5]);
    $unlimited = ($this->student)(['subscription' => 0, 'sessions_credit' => 0]);

    $this->actingAs($this->admin)->putJson(route('admin.dataReset.credits'), ['credits' => [
        ['id' => $first->id, 'credit' => 12],
        ['id' => $second->id, 'credit' => -1],
        ['id' => $same->id, 'credit' => 5],
        ['id' => $unlimited->id, 'credit' => 8],
    ]])->assertOk()->assertJsonCount(2, 'changes');

    expect($first->fresh()->sessions_credit)->toBe(12)
        ->and($second->fresh()->sessions_credit)->toBe(-1)
        ->and($same->fresh()->sessions_credit)->toBe(5)
        ->and($unlimited->fresh()->sessions_credit)->toBe(0)
        ->and(Activity::where('log_name', 'data_reset')->where('event', 'credits_set')->count())->toBe(1);
});

it('validates typed balances', function (array $credits, string $field) {
    $student = ($this->student)();
    $credits = array_map(fn (array $row) => ['id' => $row['id'] ?? $student->id] + $row, $credits);

    $this->actingAs($this->admin)->putJson(route('admin.dataReset.credits'), ['credits' => $credits])
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'nothing' => [[], 'credits'],
    'not a number' => [[['credit' => 'كثير']], 'credits.0.credit'],
    'too large' => [[['credit' => 5000]], 'credits.0.credit'],
    'unknown student' => [[['id' => 999999, 'credit' => 3]], 'credits.0.id'],
]);
