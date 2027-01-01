<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Student\ArchiveStudentAction;
use App\Actions\Student\CreateStudentAction;
use App\Actions\Student\RestoreStudentAction;
use App\Actions\Student\UpdateStudentAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ListStudentsRequest;
use App\Http\Requests\Api\V1\StoreStudentRequest;
use App\Http\Requests\Api\V1\UpdateStudentRequest;
use App\Http\Resources\V1\StudentDetailResource;
use App\Http\Resources\V1\StudentListItemResource;
use App\Models\Attendance;
use App\Models\Student;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\PathParameter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

#[Group('Students', 'The students tab: a searchable, sortable list and a detail sheet per student.', weight: 5)]
class StudentController extends Controller
{
    /**
     * List students.
     *
     * Active students the user can access, or the archived ones with `archived=1`, paginated, with memorization,
     * repetition and attendance percentages and their latest memorization rating.
     *
     * Sorting by a percentage defaults to highest first. Students with no recorded attendance sort last when
     * sorting by attendance (descending). Ties are broken by id, so pages are stable.
     */
    public function index(ListStudentsRequest $request): AnonymousResourceCollection
    {
        $sort = $request->validated('sort', 'name');
        $direction = $request->validated('direction', $sort === 'name' ? 'asc' : 'desc');

        $students = $request->boolean('archived') ? Student::onlyTrashed() : Student::query();

        $query = $request->user()->constrainStudents(self::progressQuery($students))
            ->when($request->validated('search'), fn (Builder $query, string $search) => $query->searchName($search))
            ->when($request->validated('club_id'), fn (Builder $query, int|string $id) => $query->where('club_id', $id))
            ->when($request->validated('category_id'), fn (Builder $query, int|string $id) => $query->where('category_id', $id))
            ->when($request->validated('group_id'), fn (Builder $query, int|string $id) => $query->where('group_id', $id));

        match ($sort) {
            'memorization' => $query->orderByRaw(Student::memorizationTotalSql().' '.$direction),
            'repetition' => $query->orderBy('tested_hizbs_count', $direction),
            'attendance' => $query->orderByRaw($this->attendanceRatioSql().' '.$direction),
            default => $query->orderBy('first_name', $direction)->orderBy('last_name', $direction),
        };

        $query->orderBy('students.id');

        return StudentListItemResource::collection(
            $query->paginate($request->integer('per_page', 20))
        );
    }

    /**
     * Student detail.
     *
     * Everything in the list row plus attendance per status, the subscription, the guardians, the values of the
     * edit form and the 10 most recent memorization and repetition entries. Archived students can still be
     * opened (`is_deleted: true`), e.g. from an old session sheet.
     */
    #[PathParameter('student', 'Student id.', example: 1)]
    public function show(Request $request, Student $student): StudentDetailResource
    {
        abort_unless(
            $request->user()->canAccessStudent($student),
            403,
            'غير مصرح لك بالوصول إلى هذا الطالب'
        );

        return $this->detail($student);
    }

    /**
     * Register a student.
     *
     * Same rules as the web form. A student with the same name and birthdate, archived ones included, is
     * refused with a message on `first_name`. With `insurance`, the yearly insurance is recorded as paid.
     * Documents (photo, birth certificate) are added from the web.
     */
    public function store(StoreStudentRequest $request, CreateStudentAction $createStudent): JsonResponse
    {
        $this->authorizeClass($request, $request->integer('club_id'), $request->integer('category_id'));
        $this->authorizeGroup($request);

        try {
            $student = $createStudent->execute($request->formData());
        } catch (ValidationException $exception) {
            throw ValidationException::withMessages(StoreStudentRequest::apiErrors($exception->errors()));
        }

        return $this->detail($student)->response()->setStatusCode(201);
    }

    /**
     * Update a student.
     *
     * Send the whole form. Stored documents are kept.
     */
    #[PathParameter('student', 'Student id.', example: 1)]
    public function update(UpdateStudentRequest $request, Student $student, UpdateStudentAction $updateStudent): StudentDetailResource
    {
        abort_unless($request->user()->canAccessStudent($student), 403, 'غير مصرح لك بالوصول إلى هذا الطالب');
        $this->authorizeClass($request, $request->integer('club_id'), $request->integer('category_id'));
        $this->authorizeGroup($request);

        $updateStudent->execute($student, $request->formData() + [
            'picture' => $student->picture,
            'file' => $student->file,
        ]);

        return $this->detail($student);
    }

    /**
     * Archive a student.
     *
     * Moves the student to the archive: they leave the lists and the session rosters, and everything recorded
     * for them is kept. Anyone with access to the student's club and category may do it.
     */
    #[PathParameter('student', 'Student id.', example: 1)]
    public function destroy(Request $request, Student $student, ArchiveStudentAction $archiveStudent): StudentDetailResource
    {
        abort_unless(
            $request->user()->canAccessStudent($student),
            403,
            'غير مصرح لك بالوصول إلى هذا الطالب'
        );

        $archiveStudent->execute($student, $request->user());

        return $this->detail($student);
    }

    /**
     * Restore an archived student.
     *
     * Admins only. A student who is not archived answers 404.
     */
    #[PathParameter('student', 'Student id.', example: 1)]
    public function restore(Request $request, Student $student, RestoreStudentAction $restoreStudent): StudentDetailResource
    {
        abort_unless($request->user()->isAdmin(), 403, 'استعادة الطلاب من الأرشيف متاحة للمدير فقط');
        abort_unless($student->trashed(), 404);

        $restoreStudent->execute($student, $request->user());

        return $this->detail($student);
    }

    private function authorizeClass(Request $request, ?int $clubId, ?int $categoryId): void
    {
        abort_unless($request->user()->canAccess($clubId, $categoryId), 403, 'لا تملك صلاحية على هذا القسم في هذا النادي');
    }

    /**
     * A user limited to some groups of the class must put the student in one of them.
     */
    private function authorizeGroup(Request $request): void
    {
        $request->user()->ensureGroupAllowed(
            $request->integer('club_id'),
            $request->integer('category_id'),
            $request->integer('group_id') ?: null
        );
    }

    private function detail(Student $student): StudentDetailResource
    {
        return new StudentDetailResource(
            self::progressQuery(Student::withTrashed())
                ->with(['father', 'mother'])
                ->whereKey($student->id)
                ->firstOrFail()
        );
    }

    /**
     * Students with everything StudentListItemResource reads.
     *
     * @param  Builder<Student>  $query
     * @return Builder<Student>
     */
    public static function progressQuery(Builder $query): Builder
    {
        return $query
            ->select('students.*')
            ->addSelect(['latest_memorization_rating' => Student::latestMemorizationRatingQuery()])
            ->with(['club', 'category', 'group' => fn ($group) => $group->withTrashed()])
            ->withCount(Student::progressAggregates());
    }

    /**
     * Attended / counted attendances, -1 when nothing is recorded so those students sort last on desc.
     */
    private function attendanceRatioSql(): string
    {
        $attended = "'".implode("','", Attendance::ATTENDED_STATUSES)."'";
        $excluded = "'".implode("','", Attendance::EXCLUDED_FROM_RATIO_STATUSES)."'";

        return 'COALESCE('
            ."(SELECT COUNT(*) FROM attendances WHERE attendances.student_id = students.id AND attendances.status IN ({$attended})) * 1.0"
            ." / NULLIF((SELECT COUNT(*) FROM attendances WHERE attendances.student_id = students.id AND attendances.status NOT IN ({$excluded})), 0)"
            .', -1)';
    }
}
