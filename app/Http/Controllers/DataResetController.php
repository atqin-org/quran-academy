<?php

namespace App\Http\Controllers;

use App\Actions\DataReset\ResetStudentDataAction;
use App\Actions\DataReset\SetStudentCreditsAction;
use App\Concerns\BackupDatabase;
use App\Http\Requests\ResetStudentDataRequest;
use App\Http\Requests\UpdateStudentCreditsRequest;
use App\Models\Category;
use App\Models\Club;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * «تصحيح البيانات»: lets an admin clear or correct what was recorded wrongly (attendance, memorization,
 * repetitions, session balances) for anything from one student to every club, without touching students,
 * staff or payments. Web only.
 */
class DataResetController extends Controller
{
    use BackupDatabase;

    /**
     * Students listed at most in one answer, for ticking by name and for typing balances.
     */
    private const LIST_LIMIT = 300;

    public function index(Request $request): Response
    {
        $student = $request->integer('student') ? Student::withTrashed()->find($request->integer('student')) : null;

        return Inertia::render('Dashboard/System/DataReset', [
            'clubs' => Club::query()->orderBy('name')->get(['id', 'name']),
            'categories' => Category::query()->orderBy('id')->get()->map->only(['id', 'display_name'])->values(),
            'confirmation' => ResetStudentDataRequest::CONFIRMATION,
            'preselected' => $student ? $this->row($student) : null,
        ]);
    }

    /**
     * The students of a club, category or group, or those matching a name, with their balances.
     */
    public function students(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'club_id' => ['nullable', 'integer'],
            'category_id' => ['nullable', 'integer'],
            'group_id' => ['nullable', 'integer'],
            'all' => ['sometimes', 'boolean'],
            'search' => ['nullable', 'string', 'max:100'],
            'ids' => ['sometimes', 'array', 'max:1000'],
            'ids.*' => ['integer'],
        ]);

        $search = trim((string) ($validated['search'] ?? ''));
        $scope = [
            'all' => $request->boolean('all') || $search !== '',
            'club_id' => $validated['club_id'] ?? null,
            'category_id' => $validated['category_id'] ?? null,
            'group_id' => $validated['group_id'] ?? null,
            'student_ids' => $validated['ids'] ?? [],
        ];

        $query = ResetStudentDataAction::students($scope)
            ->when($search !== '', fn ($students) => $students->searchName($search))
            ->with(['club:id,name', 'category', 'group' => fn ($group) => $group->withTrashed()]);

        return response()->json([
            'total' => (clone $query)->count(),
            'limit' => self::LIST_LIMIT,
            'students' => $query->orderBy('first_name')->orderBy('last_name')->limit(self::LIST_LIMIT)->get()
                ->map(fn (Student $student): array => $this->row($student)),
        ]);
    }

    /**
     * What a reset would change, without changing it.
     */
    public function preview(ResetStudentDataRequest $request, ResetStudentDataAction $reset): JsonResponse
    {
        return response()->json($reset->preview($request->scope(), $request->options()));
    }

    /**
     * Apply a reset, after a backup unless the admin unticked it.
     */
    public function apply(ResetStudentDataRequest $request, ResetStudentDataAction $reset): JsonResponse
    {
        $backup = null;

        if ($request->boolean('backup', true)) {
            try {
                $backup = $this->performBackup($request->user()->id);
            } catch (\Throwable $exception) {
                return response()->json([
                    'message' => 'لم يُصحَّح شيء: تعذّر إنشاء النسخة الاحتياطية أولًا. '.$exception->getMessage(),
                ], 500);
            }
        }

        $report = $reset->execute($request->scope(), $request->options(), $request->user());

        return response()->json(['message' => 'تم تصحيح البيانات', 'backup' => $backup, 'report' => $report]);
    }

    /**
     * Save the balances typed one by one.
     */
    public function credits(UpdateStudentCreditsRequest $request, SetStudentCreditsAction $setCredits): JsonResponse
    {
        $changes = $setCredits->execute($request->validated('credits'), $request->user());

        return response()->json([
            'message' => $changes === [] ? 'لا تغيير في الأرصدة' : 'تم حفظ أرصدة '.count($changes).' طالب',
            'changes' => $changes,
        ]);
    }

    /**
     * @return array{id: int, name: string, club: string|null, category: string|null, group: string|null, sessions_credit: int, unlimited: bool, archived: bool}
     */
    private function row(Student $student): array
    {
        return [
            'id' => $student->id,
            'name' => trim($student->first_name.' '.$student->last_name),
            'club' => $student->club?->name,
            'category' => $student->category?->display_name,
            'group' => $student->group?->name,
            'sessions_credit' => (int) $student->sessions_credit,
            'unlimited' => $student->hasInfiniteSessions(),
            'archived' => $student->trashed(),
        ];
    }
}
