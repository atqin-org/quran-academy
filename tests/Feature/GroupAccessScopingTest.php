<?php

use App\Actions\Group\MergeGroupsAction;
use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Group;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use App\Services\Notifications\OverduePaymentNotifier;
use App\Services\Notifications\PendingAttendanceNotifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Activitylog\Models\Activity;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->otherCategory = Category::factory()->create();

    $group = fn (string $name, int $order): Group => Group::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'name' => $name,
        'order' => $order,
    ]);
    $this->groupA = $group('أ', 1);
    $this->groupB = $group('ب', 2);
    $this->groupC = $group('ج', 3);

    // Limited: one class of the club, and only group أ of it.
    $this->limited = User::factory()->create(['role' => 'staff']);
    $this->limited->clubs()->attach($this->club);
    $this->limited->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    $this->limited->groupRestrictions()->attach($this->groupA);

    // Whole class: the same class with every group.
    $this->wholeClass = User::factory()->create(['role' => 'staff']);
    $this->wholeClass->clubs()->attach($this->club);
    $this->wholeClass->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);

    $student = fn (?Group $group): Student => Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => $group?->id,
    ]);
    $this->ownStudents = [$student($this->groupA), $student($this->groupA)];
    $this->otherStudent = $student($this->groupB);
    $this->ungroupedStudent = $student(null);

    $program = fn (?Group $group): Program => Program::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'group_id' => $group?->id,
    ]);
    $this->ownProgram = $program($this->groupA);
    $this->otherProgram = $program($this->groupB);
    $this->classProgram = $program(null);

    $session = fn (Program $program): ProgramSession => ProgramSession::factory()->create([
        'program_id' => $program->id,
        'session_date' => now()->addDay()->toDateString(),
        'status' => 'scheduled',
    ]);
    $this->ownSession = $session($this->ownProgram);
    $this->otherSession = $session($this->otherProgram);
    $this->classSession = $session($this->classProgram);

    $this->studentForm = fn (array $changes = []): array => array_replace([
        'firstName' => 'محمد',
        'lastName' => 'أمين',
        'gender' => 'male',
        'birthdate' => now()->subYears(10)->toDateString(),
        'socialStatus' => 'good',
        'hasCronicDisease' => 'no',
        'cronicDisease' => null,
        'familyStatus' => null,
        'father' => ['phone' => '0555555555', 'name' => 'علي', 'job' => null],
        'mother' => ['phone' => null, 'name' => null, 'job' => null],
        'subscription' => 1000,
        'club' => $this->club->id,
        'category' => $this->category->id,
        'group_id' => null,
        'insurance' => false,
        'picture' => null,
        'file' => null,
        'memorizationDirection' => 'descending',
    ], $changes);

    $this->programForm = fn (array $changes = []): array => array_replace([
        'name' => 'برنامج جديد',
        'subject_id' => Subject::factory()->create()->id,
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'start_date' => now()->addDay()->toDateString(),
        'end_date' => now()->addDays(14)->toDateString(),
        'days_of_week' => [['value' => 'Mon', 'label' => 'الإثنين']],
    ], $changes);
});

it('works out the groups a user is limited to', function () {
    expect($this->limited->allowedGroupIds($this->club->id, $this->category->id))->toBe([$this->groupA->id])
        ->and($this->limited->allowedGroupIds($this->club->id, $this->otherCategory->id))->toBeNull()
        ->and($this->wholeClass->allowedGroupIds($this->club->id, $this->category->id))->toBeNull()
        ->and($this->limited->canManageClass($this->club->id, $this->category->id))->toBeFalse()
        ->and($this->wholeClass->canManageClass($this->club->id, $this->category->id))->toBeTrue();
});

it('never limits an admin, even one with groups attached', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $admin->groupRestrictions()->attach($this->groupA);

    expect($admin->allowedGroupIds($this->club->id, $this->category->id))->toBeNull()
        ->and($admin->canAccessStudent($this->otherStudent))->toBeTrue();
});

it('lists only the students of the user groups', function () {
    $this->actingAs($this->limited)->get(route('students.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('students.data', 2));
});

it('still lists the whole class for a user without group limits', function () {
    $this->actingAs($this->wholeClass)->get(route('students.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('students.data', 4));
});

it('forbids opening a student outside the user groups', function (string $routeName, string $which) {
    $student = $which === 'other group' ? $this->otherStudent : $this->ungroupedStudent;

    $this->actingAs($this->limited)->get(route($routeName, $student))->assertForbidden();
})->with(['students.show', 'students.edit', 'students.payment.show'])->with(['other group', 'no group']);

it('opens a student of the user groups', function (string $routeName) {
    $this->actingAs($this->limited)->get(route($routeName, $this->ownStudents[0]))->assertOk();
})->with(['students.show', 'students.edit', 'students.payment.show']);

it('forbids archiving a student outside the user groups', function () {
    $this->actingAs($this->limited)->delete(route('students.destroy', $this->otherStudent))->assertForbidden();

    expect($this->otherStudent->fresh()->trashed())->toBeFalse();
});

it('makes a limited user put a new student in one of their groups', function (?string $group) {
    $groupId = match ($group) {
        'other' => $this->groupB->id,
        default => null,
    };

    $this->actingAs($this->limited)
        ->post(route('students.store'), ($this->studentForm)(['group_id' => $groupId]))
        ->assertSessionHasErrors(['group_id' => User::FORBIDDEN_GROUP_MESSAGE]);

    expect(Student::where('first_name', 'محمد')->exists())->toBeFalse();
})->with(['no group' => [null], 'another group' => ['other']]);

it('lets a limited user add a student to their group', function () {
    $this->actingAs($this->limited)
        ->post(route('students.store'), ($this->studentForm)(['group_id' => $this->groupA->id]))
        ->assertSessionHasNoErrors();

    expect(Student::where('first_name', 'محمد')->value('group_id'))->toBe($this->groupA->id);
});

it('lets a user with the whole class add a student without a group', function () {
    $this->actingAs($this->wholeClass)
        ->post(route('students.store'), ($this->studentForm)())
        ->assertSessionHasNoErrors();

    expect(Student::where('first_name', 'محمد')->exists())->toBeTrue();
});

it('refuses moving a student out of the user groups through the student form', function () {
    $student = $this->ownStudents[0];

    $this->actingAs($this->limited)
        ->post(route('students.update', $student), ($this->studentForm)([
            'firstName' => $student->first_name,
            'lastName' => $student->last_name,
            'group_id' => $this->groupB->id,
        ]))
        ->assertSessionHasErrors('group_id');

    expect($student->fresh()->group_id)->toBe($this->groupA->id);
});

it('lists the programs of the user groups and the whole-class ones', function () {
    $this->actingAs($this->limited)->get(route('programs.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('programs.data', 2));

    $this->actingAs($this->wholeClass)->get(route('programs.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('programs.data', 3));
});

it('shows a whole-class program read-only and hides another group program', function () {
    $this->actingAs($this->limited)->get(route('programs.show', $this->classProgram))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('program.can_manage', false));

    $this->actingAs($this->limited)->get(route('programs.show', $this->ownProgram))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('program.can_manage', true));

    $this->actingAs($this->limited)->get(route('programs.show', $this->otherProgram))->assertForbidden();
});

it('forbids a limited user from changing a whole-class program', function () {
    $this->actingAs($this->limited)->get(route('programs.edit', $this->classProgram))->assertForbidden();
    $this->actingAs($this->limited)->post(route('programs.update', $this->classProgram), ($this->programForm)())->assertForbidden();
    $this->actingAs($this->limited)->delete(route('programs.destroy', $this->classProgram))->assertForbidden();
    $this->actingAs($this->limited)
        ->post(route('programs.sessions.store', $this->classProgram), ['session_date' => now()->addDays(3)->toDateString()])
        ->assertForbidden();

    expect(Program::whereKey($this->classProgram->id)->exists())->toBeTrue();
});

it('lets a limited user change a program of their group', function () {
    $this->actingAs($this->limited)->get(route('programs.edit', $this->ownProgram))->assertOk();
    $this->actingAs($this->limited)->delete(route('programs.destroy', $this->ownProgram))->assertRedirect(route('programs.index'));

    expect(Program::whereKey($this->ownProgram->id)->exists())->toBeFalse();
});

it('makes a limited user create programs for their groups only', function () {
    $this->actingAs($this->limited)
        ->post(route('programs.store'), ($this->programForm)())
        ->assertSessionHasErrors('group_id');

    $this->actingAs($this->limited)
        ->post(route('programs.store'), ($this->programForm)(['group_id' => $this->groupB->id]))
        ->assertSessionHasErrors('group_id');

    expect(Program::where('name', 'برنامج جديد')->exists())->toBeFalse();

    $this->actingAs($this->limited)
        ->post(route('programs.store'), ($this->programForm)(['group_id' => $this->groupA->id]))
        ->assertRedirect(route('programs.index'));

    expect(Program::where('name', 'برنامج جديد')->value('group_id'))->toBe($this->groupA->id);
});

it('shows only the user students on a whole-class attendance sheet', function () {
    $this->actingAs($this->limited)->get(route('sessions.attendance', $this->classSession))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('students', 2)
            ->where('program.can_manage', false)
        );

    $this->actingAs($this->wholeClass)->get(route('sessions.attendance', $this->classSession))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('students', 4)
            ->where('program.can_manage', true)
        );
});

it('forbids opening a session of another group', function () {
    $this->actingAs($this->limited)->get(route('sessions.attendance', $this->otherSession))->assertForbidden();
});

it('records attendance in a whole-class session for the user students only', function () {
    $this->actingAs($this->limited)
        ->post(route('sessions.recordAttendance', $this->classSession), [
            'student_id' => $this->otherStudent->id,
            'status' => 'present',
        ]);

    expect(Attendance::where('student_id', $this->otherStudent->id)->exists())->toBeFalse();

    $this->actingAs($this->limited)
        ->post(route('sessions.recordAttendance', $this->classSession), [
            'student_id' => $this->ownStudents[0]->id,
            'status' => 'present',
        ]);

    expect(Attendance::where('student_id', $this->ownStudents[0]->id)->value('status'))->toBe('present');
});

it('keeps on the sheet a student recorded while in the user group', function () {
    $moved = $this->ownStudents[1];
    Attendance::create([
        'session_id' => $this->classSession->id,
        'student_id' => $moved->id,
        'group_id' => $this->groupA->id,
        'status' => 'present',
    ]);
    $moved->forceFill(['group_id' => $this->groupB->id])->saveQuietly();

    $this->actingAs($this->limited)->get(route('sessions.attendance', $this->classSession))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('students', 2));
});

it('forbids a limited user from changing a whole-class session', function () {
    $this->actingAs($this->limited)->post(route('sessions.cancel', $this->classSession))->assertForbidden();
    $this->actingAs($this->limited)->put(route('sessions.toggleOptional', $this->classSession), ['is_optional' => true])->assertForbidden();
    $this->actingAs($this->limited)
        ->post(route('sessions.update', $this->classSession), ['session_date' => now()->addDays(5)->toDateString()])
        ->assertForbidden();

    expect($this->classSession->fresh()->status)->toBe('scheduled');
});

it('lets a limited user cancel a session of their group', function () {
    $this->actingAs($this->limited)->post(route('sessions.cancel', $this->ownSession));

    expect($this->ownSession->fresh()->status)->toBe('canceled');
});

it('shows only the user groups on the groups page', function () {
    $this->actingAs($this->limited)
        ->get(route('groups.clubGroups', ['club' => $this->club->id, 'category' => $this->category->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('groups', 1)
            ->where('groups.0.id', $this->groupA->id)
            ->has('ungroupedStudents', 0)
            ->where('canManageClass', false)
            ->where('canCreateGroup', false)
            ->where('totalStudents', 2)
        );

    $this->actingAs($this->wholeClass)
        ->get(route('groups.clubGroups', ['club' => $this->club->id, 'category' => $this->category->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('groups', 3)
            ->has('ungroupedStudents', 1)
            ->where('canManageClass', true)
        );
});

it('offers a limited user only their groups in the pickers', function () {
    $this->actingAs($this->limited)
        ->getJson(route('groups.index', ['club_id' => $this->club->id, 'category_id' => $this->category->id]))
        ->assertOk()
        ->assertJsonCount(1, 'groups')
        ->assertJsonPath('groups.0.id', $this->groupA->id)
        ->assertJsonPath('restricted', true);

    $this->actingAs($this->wholeClass)
        ->getJson(route('groups.index', ['club_id' => $this->club->id, 'category_id' => $this->category->id]))
        ->assertOk()
        ->assertJsonCount(3, 'groups')
        ->assertJsonPath('restricted', false);
});

it('forbids a limited user from creating, deleting, merging or resizing groups', function () {
    $this->actingAs($this->limited)
        ->post(route('groups.store'), ['club_id' => $this->club->id, 'category_id' => $this->category->id])
        ->assertForbidden();
    $this->actingAs($this->limited)->delete(route('groups.destroy', $this->groupC))->assertForbidden();
    $this->actingAs($this->limited)->delete(route('groups.destroy', $this->groupA))->assertForbidden();
    $this->actingAs($this->limited)
        ->post(route('groups.merge'), ['source_group_id' => $this->groupA->id, 'target_group_id' => $this->groupB->id])
        ->assertForbidden();
    $this->actingAs($this->limited)->put(route('groups.updateCapacity', $this->groupA), ['capacity' => 5])->assertForbidden();

    expect(Group::where('club_id', $this->club->id)->count())->toBe(3);
});

it('lets a limited user move a student between their own groups only', function () {
    $student = $this->ownStudents[0];

    $this->actingAs($this->limited)
        ->post(route('groups.transferStudent'), ['student_id' => $student->id, 'group_id' => $this->groupB->id])
        ->assertForbidden();
    $this->actingAs($this->limited)
        ->post(route('groups.transferStudent'), ['student_id' => $this->otherStudent->id, 'group_id' => $this->groupA->id])
        ->assertForbidden();
    $this->actingAs($this->limited)
        ->post(route('groups.bulkTransfer'), ['student_ids' => [$student->id], 'group_id' => $this->groupB->id])
        ->assertForbidden();

    expect($student->fresh()->group_id)->toBe($this->groupA->id);

    $this->limited->groupRestrictions()->attach($this->groupC);
    $this->limited->flushAccessMap();

    $this->actingAs($this->limited)
        ->post(route('groups.transferStudent'), ['student_id' => $student->id, 'group_id' => $this->groupC->id]);

    expect($student->fresh()->group_id)->toBe($this->groupC->id);
});

it('keeps class settings for users with the whole class', function () {
    $configs = ['configs' => [['category_id' => $this->category->id, 'sessions_per_month' => 8]]];

    $this->actingAs($this->limited)->put(route('clubs.sessions-config.update', $this->club), $configs)->assertForbidden();
    $this->actingAs($this->wholeClass)->put(route('clubs.sessions-config.update', $this->club), $configs)->assertSessionHasNoErrors();

    $this->assertDatabaseHas('club_category_sessions', ['club_id' => $this->club->id, 'category_id' => $this->category->id, 'sessions_per_month' => 8]);
});

it('moves the limit to the target group when groups are merged', function () {
    (new MergeGroupsAction)->execute($this->groupA, $this->groupB);
    $this->limited->flushAccessMap();

    expect($this->limited->allowedGroupIds($this->club->id, $this->category->id))->toBe([$this->groupB->id])
        ->and($this->limited->canAccessStudent($this->otherStudent->fresh()))->toBeTrue();
});

it('does not open the class to a user whose group is deleted', function () {
    Student::where('group_id', $this->groupA->id)->update(['group_id' => $this->groupB->id]);
    $this->groupA->delete();
    $this->limited->flushAccessMap();

    expect($this->limited->allowedGroupIds($this->club->id, $this->category->id))->toBe([$this->groupA->id]);

    $this->actingAs($this->limited)->get(route('students.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('students.data', 0));
});

it('alerts a limited user about late payments of their students only', function () {
    $this->ownStudents[0]->forceFill(['sessions_credit' => -2, 'subscription' => 1000])->saveQuietly();
    $this->otherStudent->forceFill(['sessions_credit' => -2, 'subscription' => 1000])->saveQuietly();
    $this->ungroupedStudent->forceFill(['sessions_credit' => -2, 'subscription' => 1000])->saveQuietly();

    app(OverduePaymentNotifier::class)->sync();

    expect($this->limited->notifications()->count())->toBe(1)
        ->and($this->limited->notifications()->first()->data['student_id'])->toBe($this->ownStudents[0]->id)
        ->and($this->wholeClass->notifications()->count())->toBe(3);
});

it('alerts a limited user about unrecorded sessions of their groups and of the whole class', function () {
    foreach ([$this->ownSession, $this->otherSession, $this->classSession] as $session) {
        $session->forceFill(['session_date' => now()->subDays(3)->toDateString()])->saveQuietly();
    }

    app(PendingAttendanceNotifier::class)->sync();

    $alerted = $this->limited->notifications()->get()->map(fn ($notification) => $notification->data['id'])->sort()->values()->all();

    expect($alerted)->toBe(collect([$this->ownSession->id, $this->classSession->id])->sort()->values()->all())
        ->and($this->wholeClass->notifications()->count())->toBe(3);
});

it('exports the attendance register of the user groups only', function () {
    $url = fn (array $query = []): string => route('groups.attendanceExport', array_merge([
        'club' => $this->club->id,
        'category' => $this->category->id,
        'from' => '2026-03-01',
        'to' => '2026-03-31',
        'layout' => 'per_group',
    ], $query));

    $this->actingAs($this->limited)
        ->get($url(['group_ids' => [$this->groupB->id]]))
        ->assertSessionHasErrors(['group_ids' => User::FORBIDDEN_GROUP_MESSAGE]);

    $this->actingAs($this->limited)->get($url())->assertOk();

    $log = Activity::query()->where('log_name', 'group')->latest('id')->first();

    expect($log->properties['group_ids'])->toBe([$this->groupA->id]);
});
