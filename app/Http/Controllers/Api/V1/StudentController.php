<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ListStudentsRequest;
use App\Http\Resources\V1\StudentDetailResource;
use App\Http\Resources\V1\StudentListItemResource;
use App\Models\Attendance;
use App\Models\Student;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\PathParameter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

#[Group('Students', 'The students tab: a searchable, sortable list and a detail sheet per student.', weight: 5)]
class StudentController extends Controller
{
    /**
     * List students.
     *
     * Active (not archived) students the user can access, paginated, with memorization, repetition and
     * attendance percentages and their latest memorization rating.
     *
     * Sorting by a percentage defaults to highest first. Students with no recorded attendance sort last when
     * sorting by attendance (descending). Ties are broken by id, so pages are stable.
     */
    public function index(ListStudentsRequest $request): AnonymousResourceCollection
    {
        $sort = $request->validated('sort', 'name');
        $direction = $request->validated('direction', $sort === 'name' ? 'asc' : 'desc');

        $query = $request->user()->constrainQuery(self::progressQuery(Student::query()))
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
     * Everything in the list row plus remaining credits and the 10 most recent memorization and repetition
     * entries. Archived students can still be opened (`is_deleted: true`), e.g. from an old session sheet.
     */
    #[PathParameter('student', 'Student id.', example: 1)]
    public function show(Request $request, Student $student): StudentDetailResource
    {
        abort_unless(
            $request->user()->canAccess($student->club_id, $student->category_id),
            403,
            'غير مصرح لك بالوصول إلى هذا الطالب'
        );

        return new StudentDetailResource(
            self::progressQuery(Student::withTrashed())->whereKey($student->id)->firstOrFail()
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
