<?php

namespace App\Actions\Category;

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\ClubCategorySession;
use App\Models\Group;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\Student;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class MergeUnderTenCategoriesAction
{
    public const CATEGORY_NAME = 'أقل من 10 سنوات';

    /**
     * What each side is called in the names of its groups.
     */
    private const SIDE_LABELS = ['male' => 'ذكور', 'female' => 'إناث'];

    private const SIDE_NAMES = ['male' => 'boys', 'female' => 'girls'];

    /**
     * Width of the `groups.name` column.
     */
    private const GROUP_NAME_LENGTH = 10;

    /**
     * Merge the boys' and the girls' «أقل من 10 سنوات» categories into one, keeping the two sides apart as groups.
     *
     * The boys' category row is kept and loses its gender; the girls' row is archived. In every club each side's
     * groups move over with the side's name in front («ذكور أ»), students without a group get a group named after
     * the side («ذكور»), and a program that covered a whole side is tied to that side's group, or split into one
     * program per group when the side has several. Everything runs in one transaction; with `$dryRun` it is
     * rolled back, so the report describes exactly what a real run does.
     *
     * @return array{merged: bool, message: string, clubs: array<int, array{club: string, lines: array<int, string>}>, staff_access: int}
     */
    public function execute(bool $dryRun = false): array
    {
        $boys = $this->category('male');
        $girls = $this->category('female');

        if ($boys === null || $girls === null) {
            return [
                'merged' => false,
                'message' => 'Nothing to do: the two «'.self::CATEGORY_NAME.'» categories (boys and girls) were not both found. They may already be merged.',
                'clubs' => [],
                'staff_access' => 0,
            ];
        }

        DB::beginTransaction();

        try {
            $report = $this->merge($boys, $girls);
        } catch (\Throwable $exception) {
            DB::rollBack();

            throw $exception;
        }

        if ($dryRun) {
            DB::rollBack();
        } else {
            DB::commit();
        }

        Category::clearDuplicateNamesCache();

        return $report;
    }

    private function category(string $gender): ?Category
    {
        return Category::query()
            ->where('name', self::CATEGORY_NAME)
            ->where('gender', $gender)
            ->orderBy('id')
            ->first();
    }

    /**
     * @return array{merged: bool, message: string, clubs: array<int, array{club: string, lines: array<int, string>}>, staff_access: int}
     */
    private function merge(Category $boys, Category $girls): array
    {
        $sides = ['male' => $boys, 'female' => $girls];
        $categoryIds = [$boys->id, $girls->id];

        $clubIds = collect()
            ->merge(Student::withTrashed()->whereIn('category_id', $categoryIds)->distinct()->pluck('club_id'))
            ->merge(Group::withTrashed()->whereIn('category_id', $categoryIds)->distinct()->pluck('club_id'))
            ->merge(Program::query()->whereIn('category_id', $categoryIds)->distinct()->pluck('club_id'))
            ->merge(ClubCategorySession::query()->whereIn('category_id', $categoryIds)->distinct()->pluck('club_id'))
            ->filter()
            ->unique()
            ->sort()
            ->values();

        $clubNames = Club::withTrashed()->whereIn('id', $clubIds)->pluck('name', 'id');
        $clubs = [];

        foreach ($clubIds as $clubId) {
            $clubId = (int) $clubId;
            $configs = ClubCategorySession::query()
                ->where('club_id', $clubId)
                ->whereIn('category_id', $categoryIds)
                ->get()
                ->keyBy('category_id');

            $lines = [];
            foreach ($sides as $gender => $category) {
                $lines = array_merge($lines, $this->mergeSide($clubId, $gender, $category, $boys, $configs->get($category->id)));
            }
            $lines = array_merge($lines, $this->mergeConfigs($configs->get($boys->id), $configs->get($girls->id), $boys));

            $clubs[] = ['club' => (string) ($clubNames[$clubId] ?? "#{$clubId}"), 'lines' => $lines];
        }

        $staffAccess = $this->mergeStaffAccess($boys, $girls);

        $boys->update(['gender' => null]);
        $girls->delete();

        activity('category')
            ->performedOn($boys)
            ->event('merged')
            ->withProperties(['archived_category_id' => $girls->id, 'clubs' => count($clubs)])
            ->log('تم دمج فئتي «'.self::CATEGORY_NAME.'» (ذكور وإناث) في فئة واحدة');

        return [
            'merged' => true,
            'message' => 'Category #'.$boys->id.' is now «'.self::CATEGORY_NAME.'» for boys and girls; category #'.$girls->id.' is archived.',
            'clubs' => $clubs,
            'staff_access' => $staffAccess,
        ];
    }

    /**
     * Move one side (boys or girls) of one club into the merged category.
     *
     * @return array<int, string>
     */
    private function mergeSide(int $clubId, string $gender, Category $side, Category $merged, ?ClubCategorySession $config): array
    {
        $label = self::SIDE_LABELS[$gender];
        $who = self::SIDE_NAMES[$gender];
        $lines = [];

        $groups = Group::withTrashed()
            ->where('club_id', $clubId)
            ->where('category_id', $side->id)
            ->orderBy('order')
            ->orderBy('id')
            ->get();
        $activeGroupIds = $groups->reject->trashed()->pluck('id');

        $students = fn () => Student::withTrashed()->where('club_id', $clubId)->where('category_id', $side->id);
        $withoutGroup = fn () => $students()->where(
            fn ($query) => $query->whereNull('group_id')->orWhereNotIn('group_id', $activeGroupIds)
        );

        $studentCount = $students()->count();
        $activeWithoutGroup = $withoutGroup()->whereNull('deleted_at')->count();
        $wholeSidePrograms = Program::query()
            ->where('club_id', $clubId)
            ->where('category_id', $side->id)
            ->whereNull('group_id')
            ->exists();

        $orderOffset = (int) Group::withTrashed()->where('club_id', $clubId)->where('category_id', $merged->id)->max('order');

        foreach ($groups as $group) {
            $oldName = $group->name;
            $group->update([
                'category_id' => $merged->id,
                'name' => $this->groupName($clubId, $merged->id, $label.' '.$oldName, $group->trashed()),
                'order' => $side->is($merged) ? $group->order : $orderOffset + $group->order,
            ]);

            if (! $group->trashed()) {
                $lines[] = "{$who}: group «{$oldName}» becomes «{$group->name}»";
            }
        }

        $needsOwnGroup = $activeGroupIds->isEmpty()
            ? ($studentCount > 0 || $wholeSidePrograms)
            : $activeWithoutGroup > 0;

        $targets = Group::query()->whereIn('id', $activeGroupIds)->orderBy('order')->orderBy('id')->get();

        if ($needsOwnGroup) {
            $own = Group::create([
                'club_id' => $clubId,
                'category_id' => $merged->id,
                'name' => $this->groupName($clubId, $merged->id, $label, false),
                'order' => Group::getNextOrder($clubId, $merged->id),
                'is_active' => true,
                'capacity' => $activeGroupIds->isEmpty() ? $config?->capacity : null,
            ]);

            $moved = $withoutGroup()->update(['group_id' => $own->id]);
            $targets->push($own);

            $lines[] = "{$who}: new group «{$own->name}» with {$moved} student(s)"
                .($own->capacity ? " and capacity {$own->capacity}" : '');
        }

        $students()->update(['category_id' => $merged->id]);

        $programs = Program::query()->where('club_id', $clubId)->where('category_id', $side->id)->orderBy('id')->get();

        foreach ($programs as $program) {
            $program->category_id = $merged->id;

            if ($program->group_id !== null || $targets->isEmpty()) {
                $program->save();

                continue;
            }

            if ($targets->count() === 1) {
                $program->group_id = $targets->first()->id;
                $program->save();
                $lines[] = "{$who}: program «{$program->name}» is tied to group «{$targets->first()->name}»";

                continue;
            }

            $lines = array_merge($lines, $this->splitProgram($program, $targets, $who));
        }

        if ($lines === [] && $studentCount > 0) {
            $lines[] = "{$who}: {$studentCount} student(s) keep their groups";
        }

        return $lines;
    }

    /**
     * Turn a program that covered a whole side into one program per group.
     *
     * The program itself goes to the first group. Every other group gets a copy with the same sessions, and
     * the attendance and repetition records of that group's students move to the copy.
     *
     * @param  Collection<int, Group>  $groups
     * @return array<int, string>
     */
    private function splitProgram(Program $program, Collection $groups, string $who): array
    {
        $originalName = $program->name;
        $sessions = ProgramSession::query()->where('program_id', $program->id)->orderBy('id')->get();
        $lines = [];

        $first = $groups->first();
        $program->name = $this->programName($originalName, $first);
        $program->group_id = $first->id;
        $program->save();

        $lines[] = "{$who}: program «{$originalName}» is split into {$groups->count()} programs, each with {$sessions->count()} session(s)";
        $lines[] = "  - «{$program->name}» keeps the records of group «{$first->name}» and of students who left";

        foreach ($groups->slice(1) as $group) {
            $copy = $program->replicate();
            $copy->name = $this->programName($originalName, $group);
            $copy->group_id = $group->id;
            $copy->save();

            $studentIds = Student::withTrashed()->where('group_id', $group->id)->pluck('id');
            $attendances = 0;
            $repetitions = 0;

            foreach ($sessions as $session) {
                $sessionCopy = $session->replicate();
                $sessionCopy->program_id = $copy->id;
                ProgramSession::withoutEvents(fn () => $sessionCopy->save());

                if ($studentIds->isEmpty()) {
                    continue;
                }

                $attendances += Attendance::query()
                    ->where('session_id', $session->id)
                    ->whereIn('student_id', $studentIds)
                    ->update(['session_id' => $sessionCopy->id]);
                $repetitions += Repetition::query()
                    ->where('session_id', $session->id)
                    ->whereIn('student_id', $studentIds)
                    ->update(['session_id' => $sessionCopy->id]);
            }

            $lines[] = "  - «{$copy->name}» receives {$attendances} attendance and {$repetitions} repetition record(s)";
        }

        return $lines;
    }

    /**
     * Keep one sessions-per-month and capacity setting for the merged category of a club.
     *
     * @return array<int, string>
     */
    private function mergeConfigs(?ClubCategorySession $boys, ?ClubCategorySession $girls, Category $merged): array
    {
        if ($girls === null) {
            return [];
        }

        if ($boys === null) {
            $girls->update(['category_id' => $merged->id]);

            return [];
        }

        $lines = [];
        $sessions = max($boys->sessions_per_month, $girls->sessions_per_month);
        $capacities = array_filter([$boys->capacity, $girls->capacity]);

        if ($boys->sessions_per_month !== $girls->sessions_per_month) {
            $lines[] = "settings: sessions per month differ (boys {$boys->sessions_per_month}, girls {$girls->sessions_per_month}); {$sessions} is kept";
        }

        $boys->update([
            'sessions_per_month' => $sessions,
            'capacity' => $capacities === [] ? null : array_sum($capacities),
        ]);
        $girls->delete();

        return $lines;
    }

    /**
     * Staff limited to the girls' category become limited to the merged one.
     */
    private function mergeStaffAccess(Category $merged, Category $archived): int
    {
        $rows = DB::table('category_club_user')->where('category_id', $archived->id)->get();

        foreach ($rows as $row) {
            $alreadyAllowed = DB::table('category_club_user')
                ->where('user_id', $row->user_id)
                ->where('club_id', $row->club_id)
                ->where('category_id', $merged->id)
                ->exists();

            if ($alreadyAllowed) {
                DB::table('category_club_user')->where('id', $row->id)->delete();
            } else {
                DB::table('category_club_user')->where('id', $row->id)->update(['category_id' => $merged->id]);
            }
        }

        return $rows->count();
    }

    /**
     * A group name that fits the column and is not taken by an active group of the class.
     */
    private function groupName(int $clubId, int $categoryId, string $wanted, bool $trashed): string
    {
        $wanted = mb_substr($wanted, 0, self::GROUP_NAME_LENGTH);

        if ($trashed) {
            return $wanted;
        }

        $taken = Group::query()->where('club_id', $clubId)->where('category_id', $categoryId)->pluck('name')->all();
        $name = $wanted;

        for ($number = 2; in_array($name, $taken, true); $number++) {
            $name = mb_substr($wanted, 0, self::GROUP_NAME_LENGTH - mb_strlen((string) $number) - 1).' '.$number;
        }

        return $name;
    }

    private function programName(string $name, Group $group): string
    {
        return mb_substr($name, 0, 255 - mb_strlen($group->name) - 7).' - فوج '.$group->name;
    }
}
