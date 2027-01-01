<?php

use App\Actions\Category\MergeUnderTenCategoriesAction;
use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\ClubCategorySession;
use App\Models\Group;
use App\Models\Hizb;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\AhzabAthmanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->boys = Category::factory()->create(['name' => MergeUnderTenCategoriesAction::CATEGORY_NAME, 'gender' => 'male']);
    $this->girls = Category::factory()->create(['name' => MergeUnderTenCategoriesAction::CATEGORY_NAME, 'gender' => 'female']);
    $this->other = Category::factory()->create(['name' => 'أكبر من 10 سنوات', 'gender' => 'male']);
    $this->club = Club::factory()->create();

    $this->students = fn (Category $category, int $count, ?Group $group = null, ?Club $club = null) => Student::factory()
        ->count($count)
        ->create([
            'club_id' => ($club ?? $this->club)->id,
            'category_id' => $category->id,
            'group_id' => $group?->id,
        ]);

    $this->group = fn (Category $category, string $name, int $order = 1, ?Club $club = null): Group => Group::factory()->create([
        'club_id' => ($club ?? $this->club)->id,
        'category_id' => $category->id,
        'name' => $name,
        'order' => $order,
    ]);

    $this->program = fn (Category $category, ?Group $group = null, string $name = 'برنامج الحفظ'): Program => Program::factory()->create([
        'name' => $name,
        'club_id' => $this->club->id,
        'category_id' => $category->id,
        'group_id' => $group?->id,
    ]);

    $this->merge = fn (bool $dryRun = false): array => (new MergeUnderTenCategoriesAction)->execute($dryRun);

    /** Names of the active groups of the merged class, in order. */
    $this->groupNames = fn (?Club $club = null): array => Group::query()
        ->where('club_id', ($club ?? $this->club)->id)
        ->where('category_id', $this->boys->id)
        ->orderBy('order')
        ->orderBy('id')
        ->pluck('name')
        ->all();
});

it('keeps the boys\' category without a gender and archives the girls\' one', function () {
    ($this->students)($this->boys, 1);

    $report = ($this->merge)();

    expect($report['merged'])->toBeTrue()
        ->and($this->boys->fresh()->gender)->toBeNull()
        ->and($this->boys->fresh()->display_name)->toBe(MergeUnderTenCategoriesAction::CATEGORY_NAME)
        ->and($this->girls->fresh()->trashed())->toBeTrue()
        ->and($this->other->fresh()->gender)->toBe('male');
});

it('puts each side in its own new group when neither side had groups', function () {
    $boys = ($this->students)($this->boys, 3);
    $girls = ($this->students)($this->girls, 2);

    ($this->merge)();

    expect(($this->groupNames)())->toBe(['ذكور', 'إناث']);

    $boysGroup = Group::where('name', 'ذكور')->sole();
    $girlsGroup = Group::where('name', 'إناث')->sole();

    expect($boys->map->fresh()->pluck('group_id')->unique()->all())->toBe([$boysGroup->id])
        ->and($girls->map->fresh()->pluck('group_id')->unique()->all())->toBe([$girlsGroup->id])
        ->and(Student::where('category_id', $this->girls->id)->count())->toBe(0)
        ->and(Student::where('category_id', $this->boys->id)->count())->toBe(5);
});

it('moves two groups of each side into four groups named after their side', function () {
    $boysA = ($this->group)($this->boys, 'أ', 1);
    $boysB = ($this->group)($this->boys, 'ب', 2);
    $girlsA = ($this->group)($this->girls, 'أ', 1);
    $girlsB = ($this->group)($this->girls, 'ب', 2);
    $inGirlsB = ($this->students)($this->girls, 2, $girlsB);
    ($this->students)($this->boys, 2, $boysA);
    ($this->students)($this->boys, 1, $boysB);
    ($this->students)($this->girls, 1, $girlsA);

    ($this->merge)();

    expect(($this->groupNames)())->toBe(['ذكور أ', 'ذكور ب', 'إناث أ', 'إناث ب'])
        ->and($girlsB->fresh()->category_id)->toBe($this->boys->id)
        ->and($inGirlsB->map->fresh()->pluck('group_id')->unique()->all())->toBe([$girlsB->id])
        ->and($inGirlsB->first()->fresh()->category_id)->toBe($this->boys->id);
});

it('adds a group for the students of a side who had none, beside its existing groups', function () {
    $boysA = ($this->group)($this->boys, 'أ', 1);
    $grouped = ($this->students)($this->boys, 2, $boysA);
    $loose = ($this->students)($this->boys, 2);

    ($this->merge)();

    expect(($this->groupNames)())->toBe(['ذكور أ', 'ذكور'])
        ->and($grouped->map->fresh()->pluck('group_id')->unique()->all())->toBe([$boysA->id])
        ->and($loose->map->fresh()->pluck('group_id')->unique()->all())->toBe([Group::where('name', 'ذكور')->sole()->id]);
});

it('does not add a group when every student of the side already has one', function () {
    $girlsA = ($this->group)($this->girls, 'أ', 1);
    ($this->students)($this->girls, 2, $girlsA);

    ($this->merge)();

    expect(($this->groupNames)())->toBe(['إناث أ']);
});

it('moves archived students and deleted groups too', function () {
    $deletedGroup = ($this->group)($this->girls, 'ج', 3);
    $deletedGroup->delete();
    $archived = ($this->students)($this->girls, 1)->first();
    $archived->delete();
    $active = ($this->students)($this->girls, 1)->first();

    ($this->merge)();

    $girlsGroup = Group::where('name', 'إناث')->sole();

    expect(Student::withTrashed()->find($archived->id)->category_id)->toBe($this->boys->id)
        ->and(Student::withTrashed()->find($archived->id)->group_id)->toBe($girlsGroup->id)
        ->and($active->fresh()->group_id)->toBe($girlsGroup->id)
        ->and(Group::withTrashed()->find($deletedGroup->id)->category_id)->toBe($this->boys->id)
        ->and(Group::withTrashed()->where('category_id', $this->girls->id)->count())->toBe(0);
});

it('leaves a program that is tied to a group on that group', function () {
    $girlsA = ($this->group)($this->girls, 'أ', 1);
    ($this->students)($this->girls, 1, $girlsA);
    $program = ($this->program)($this->girls, $girlsA);

    ($this->merge)();

    expect($program->fresh()->category_id)->toBe($this->boys->id)
        ->and($program->fresh()->group_id)->toBe($girlsA->id)
        ->and($program->fresh()->name)->toBe('برنامج الحفظ')
        ->and(Program::count())->toBe(1);
});

it('ties a program for a whole side to that side\'s only group, keeping its roster', function () {
    $boys = ($this->students)($this->boys, 2);
    ($this->students)($this->girls, 3);
    $program = ($this->program)($this->boys);
    $session = ProgramSession::factory()->create(['program_id' => $program->id]);
    $rosterBefore = $session->rosterQuery()->pluck('id')->sort()->values()->all();

    ($this->merge)();

    expect($program->fresh()->group_id)->toBe(Group::where('name', 'ذكور')->sole()->id)
        ->and($session->fresh()->rosterQuery()->pluck('id')->sort()->values()->all())->toBe($rosterBefore)
        ->and($rosterBefore)->toBe($boys->pluck('id')->sort()->values()->all());
});

it('gives a side with a program but no students its own group', function () {
    $program = ($this->program)($this->girls);

    ($this->merge)();

    expect($program->fresh()->group_id)->toBe(Group::where('name', 'إناث')->sole()->id);
});

it('splits a program for a whole side across its groups, records following each student', function () {
    $boysA = ($this->group)($this->boys, 'أ', 1);
    $boysB = ($this->group)($this->boys, 'ب', 2);
    $inA = ($this->students)($this->boys, 1, $boysA)->first();
    $inB = ($this->students)($this->boys, 1, $boysB)->first();
    $left = ($this->students)($this->other, 1)->first();

    $program = ($this->program)($this->boys);
    $first = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => '2026-11-02', 'status' => 'completed']);
    $second = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => '2026-11-04', 'status' => 'scheduled', 'is_optional' => true]);

    foreach ([$inA, $inB, $left] as $student) {
        Attendance::factory()->create(['session_id' => $first->id, 'student_id' => $student->id, 'status' => 'present']);
    }
    $this->seed(AhzabAthmanSeeder::class);
    $repetition = Repetition::factory()->create([
        'session_id' => $first->id,
        'student_id' => $inB->id,
        'hizb_id' => Hizb::query()->value('id'),
    ]);

    $report = ($this->merge)();

    $original = $program->fresh();
    $copy = Program::where('group_id', $boysB->id)->sole();
    $copySessions = ProgramSession::where('program_id', $copy->id)->orderBy('session_date')->get();

    expect(Program::count())->toBe(2)
        ->and($original->group_id)->toBe($boysA->id)
        ->and($original->name)->toBe('برنامج الحفظ - فوج ذكور أ')
        ->and($copy->name)->toBe('برنامج الحفظ - فوج ذكور ب')
        ->and($copy->category_id)->toBe($this->boys->id)
        ->and($copy->subject_id)->toBe($original->subject_id)
        ->and($copy->days_of_week)->toBe($original->days_of_week)
        ->and($copySessions)->toHaveCount(2)
        ->and($copySessions[0]->session_date->format('Y-m-d'))->toBe('2026-11-02')
        ->and($copySessions[0]->status)->toBe('completed')
        ->and($copySessions[1]->is_optional)->toBeTrue()
        ->and(Attendance::where('session_id', $first->id)->pluck('student_id')->sort()->values()->all())
        ->toBe(collect([$inA->id, $left->id])->sort()->values()->all())
        ->and(Attendance::where('session_id', $copySessions[0]->id)->pluck('student_id')->all())->toBe([$inB->id])
        ->and($repetition->fresh()->session_id)->toBe($copySessions[0]->id)
        ->and(Attendance::count())->toBe(3)
        ->and(implode("\n", $report['clubs'][0]['lines']))->toContain('is split into 2 programs');
});

it('keeps the higher sessions per month, adds up capacities, and says when they differed', function () {
    ClubCategorySession::create(['club_id' => $this->club->id, 'category_id' => $this->boys->id, 'sessions_per_month' => 8, 'capacity' => 20]);
    ClubCategorySession::create(['club_id' => $this->club->id, 'category_id' => $this->girls->id, 'sessions_per_month' => 12, 'capacity' => 15]);
    ($this->students)($this->boys, 1);
    ($this->students)($this->girls, 1);

    $report = ($this->merge)();

    $config = ClubCategorySession::where('club_id', $this->club->id)->sole();

    expect($config->category_id)->toBe($this->boys->id)
        ->and($config->sessions_per_month)->toBe(12)
        ->and($config->capacity)->toBe(35)
        ->and(Group::where('name', 'ذكور')->sole()->capacity)->toBe(20)
        ->and(Group::where('name', 'إناث')->sole()->capacity)->toBe(15)
        ->and(implode("\n", $report['clubs'][0]['lines']))->toContain('sessions per month differ (boys 8, girls 12); 12 is kept');
});

it('moves a setting that only the girls had', function () {
    ClubCategorySession::create(['club_id' => $this->club->id, 'category_id' => $this->girls->id, 'sessions_per_month' => 10]);

    ($this->merge)();

    expect(ClubCategorySession::where('club_id', $this->club->id)->sole()->category_id)->toBe($this->boys->id)
        ->and(ClubCategorySession::where('club_id', $this->club->id)->sole()->sessions_per_month)->toBe(10);
});

it('gives staff limited to one side access to the merged category, once', function () {
    $onlyGirls = User::factory()->create(['role' => 'teacher']);
    $onlyGirls->clubs()->attach($this->club);
    $onlyGirls->categoryRestrictions()->attach($this->girls, ['club_id' => $this->club->id]);

    $both = User::factory()->create(['role' => 'teacher']);
    $both->clubs()->attach($this->club);
    $both->categoryRestrictions()->attach($this->boys, ['club_id' => $this->club->id]);
    $both->categoryRestrictions()->attach($this->girls, ['club_id' => $this->club->id]);

    $report = ($this->merge)();

    expect($report['staff_access'])->toBe(2)
        ->and(DB::table('category_club_user')->where('category_id', $this->girls->id)->count())->toBe(0)
        ->and(DB::table('category_club_user')->where('user_id', $onlyGirls->id)->pluck('category_id')->all())->toBe([$this->boys->id])
        ->and(DB::table('category_club_user')->where('user_id', $both->id)->pluck('category_id')->all())->toBe([$this->boys->id])
        ->and($onlyGirls->fresh()->canAccess($this->club->id, $this->boys->id))->toBeTrue();
});

it('handles each club on its own', function () {
    $second = Club::factory()->create();
    ($this->students)($this->boys, 2);
    ($this->students)($this->girls, 1, null, $second);

    $report = ($this->merge)();

    expect(($this->groupNames)())->toBe(['ذكور'])
        ->and(($this->groupNames)($second))->toBe(['إناث'])
        ->and($report['clubs'])->toHaveCount(2);
});

it('does not touch other categories', function () {
    $otherGroup = ($this->group)($this->other, 'أ', 1);
    $otherStudents = ($this->students)($this->other, 2, $otherGroup);
    $otherProgram = ($this->program)($this->other);

    ($this->merge)();

    expect($otherGroup->fresh()->name)->toBe('أ')
        ->and($otherGroup->fresh()->category_id)->toBe($this->other->id)
        ->and($otherStudents->map->fresh()->pluck('category_id')->unique()->all())->toBe([$this->other->id])
        ->and($otherProgram->fresh()->group_id)->toBeNull();
});

it('changes nothing on a dry run but reports the same as a real run', function () {
    $boysA = ($this->group)($this->boys, 'أ', 1);
    ($this->students)($this->boys, 2, $boysA);
    ($this->students)($this->girls, 2);
    ($this->program)($this->girls);

    $preview = ($this->merge)(dryRun: true);

    expect($preview['merged'])->toBeTrue()
        ->and($this->boys->fresh()->gender)->toBe('male')
        ->and($this->girls->fresh()->trashed())->toBeFalse()
        ->and($boysA->fresh()->name)->toBe('أ')
        ->and(Group::count())->toBe(1)
        ->and(Student::where('category_id', $this->girls->id)->count())->toBe(2)
        ->and(Program::whereNotNull('group_id')->count())->toBe(0);

    $real = ($this->merge)();

    expect($real['clubs'])->toBe($preview['clubs']);
});

it('has nothing to do the second time', function () {
    ($this->students)($this->boys, 1);
    ($this->merge)();
    $groups = Group::count();

    $again = ($this->merge)();

    expect($again['merged'])->toBeFalse()
        ->and(Group::count())->toBe($groups);
});

it('previews from the command without changing anything', function () {
    ($this->students)($this->boys, 2);

    $this->artisan('categories:merge-under-ten', ['--dry-run' => true])
        ->expectsOutputToContain('new group «ذكور» with 2 student(s)')
        ->expectsOutputToContain('Dry run: nothing was changed.')
        ->assertSuccessful();

    expect(Group::count())->toBe(0)->and($this->girls->fresh()->trashed())->toBeFalse();
});

it('applies from the command after confirmation, and not when refused', function () {
    ($this->students)($this->boys, 2);

    $this->artisan('categories:merge-under-ten')
        ->expectsConfirmation('Apply these changes? Take a database backup first. This cannot be undone automatically.', 'no')
        ->expectsOutputToContain('Cancelled: nothing was changed.')
        ->assertSuccessful();

    expect(Group::count())->toBe(0);

    $this->artisan('categories:merge-under-ten', ['--force' => true])->assertSuccessful();

    expect(Group::where('name', 'ذكور')->count())->toBe(1)
        ->and($this->girls->fresh()->trashed())->toBeTrue();

    $this->artisan('categories:merge-under-ten', ['--force' => true])
        ->expectsOutputToContain('Nothing to do')
        ->assertSuccessful();
});
