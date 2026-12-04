<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StatisticsSummaryRequest;
use App\Http\Resources\V1\StudentListItemResource;
use App\Models\Attendance;
use App\Models\Program;
use App\Models\Repetition;
use App\Models\Student;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

#[Group('Statistics', 'The statistics tab, computed over the user\'s access scope.', weight: 6)]
class StatisticsController extends Controller
{
    private const RATINGS = ['great', 'good', 'mid', 'bad', 'not_memorized'];

    private const STATUSES = ['present', 'late_excused', 'absent', 'excused', 'kicked'];

    /**
     * Statistics summary.
     *
     * Every figure of the statistics tab in one call, for the students and programs the user can access
     * (admins: every club). Combine filters to drill down: `club_id`, `category_id`, or a single `program_id`
     * (its club + category + group and its sessions only).
     *
     * `from` / `to` limit attendance and rating counts by session date and the program list by overlap.
     * Memorization and repetition averages and the ranking are cumulative, since progress is not dated.
     * A user with no access gets zeros and empty lists, not an error.
     */
    public function summary(StatisticsSummaryRequest $request): JsonResponse
    {
        $user = $request->user();
        $program = $request->validated('program_id') ? Program::query()->find($request->validated('program_id')) : null;

        abort_if(
            $program && ! $user->canAccess($program->club_id, $program->category_id),
            403,
            'غير مصرح لك بالوصول إلى هذا البرنامج'
        );

        $students = $this->scopedStudents($request, $program);
        $studentsCount = (clone $students)->count();
        $studentIds = (clone $students)->select('students.id');

        $averageHizbs = $studentsCount > 0
            ? (float) (clone $students)->avg(DB::raw(Student::memorizationTotalSql()))
            : 0.0;

        $testedPairs = Repetition::query()->whereIn('student_id', $studentIds)->select('student_id', 'hizb_id')->distinct();
        $averageTested = $studentsCount > 0 ? DB::query()->fromSub($testedPairs, 'pairs')->count() / $studentsCount : 0.0;

        $attendances = Attendance::query()
            ->whereIn('student_id', $studentIds)
            ->whereHas('session', fn (Builder $query) => $this->scopeSessions($query, $request, $program));

        $byStatus = array_merge(
            array_fill_keys(self::STATUSES, 0),
            (clone $attendances)->groupBy('status')->selectRaw('status, count(*) as total')->pluck('total', 'status')->map(fn ($total) => (int) $total)->all(),
        );
        $attended = collect(Attendance::ATTENDED_STATUSES)->sum(fn (string $status) => $byStatus[$status] ?? 0);
        $counted = collect($byStatus)->except(Attendance::EXCLUDED_FROM_RATIO_STATUSES)->sum();

        $repetitionRatings = Repetition::query()
            ->whereIn('student_id', $studentIds)
            ->whereHas('session', fn (Builder $query) => $this->scopeSessions($query, $request, $program))
            ->whereNotNull('overall_rating')
            ->groupBy('overall_rating')
            ->selectRaw('overall_rating, count(*) as total')
            ->pluck('total', 'overall_rating');

        $memorizationRatings = (clone $attendances)
            ->whereNotNull('memorization_rating')
            ->groupBy('memorization_rating')
            ->selectRaw('memorization_rating, count(*) as total')
            ->pluck('total', 'memorization_rating');

        $ranking = StudentController::progressQuery(clone $students)
            ->orderByRaw(Student::memorizationTotalSql().' desc')
            ->orderByDesc('tested_hizbs_count')
            ->orderBy('first_name')
            ->limit($request->integer('ranking_limit', 10))
            ->get();

        return response()->json(['data' => [
            /**
             * Active students in scope.
             *
             * @example 42
             */
            'students_count' => $studentsCount,
            /** Cumulative memorization (not limited by the date range). */
            'memorization' => [
                /**
                 * Average memorized ahzab per student.
                 *
                 * @example 14.5
                 */
                'average_hizbs' => round($averageHizbs, 1),
                /**
                 * `average_hizbs` out of 60.
                 *
                 * @example 24.2
                 */
                'average_percentage' => round($averageHizbs / 60 * 100, 1),
            ],
            /** Cumulative repetition (not limited by the date range). */
            'repetition' => [
                /**
                 * Average distinct ahzab tested per student.
                 *
                 * @example 6.2
                 */
                'average_hizbs' => round($averageTested, 1),
                /** @example 10.3 */
                'average_percentage' => round($averageTested / 60 * 100, 1),
            ],
            /** Attendance in the date range, for non-canceled sessions. */
            'attendance' => [
                /**
                 * `attended` / `total` as a percentage, one decimal. Null when nothing counts.
                 *
                 * @example 87.5
                 */
                'rate' => $counted > 0 ? round($attended / $counted * 100, 1) : null,
                /**
                 * `present` + `late_excused` records.
                 *
                 * @example 140
                 */
                'attended' => $attended,
                /**
                 * Every record except `excused`.
                 *
                 * @example 160
                 */
                'total' => $counted,
                /**
                 * Record count per status; every status is always present.
                 *
                 * @var array{present: int, late_excused: int, absent: int, excused: int, kicked: int}
                 *
                 * @example {"present":120,"late_excused":20,"absent":18,"excused":6,"kicked":2}
                 */
                'by_status' => $byStatus,
            ],
            /** Rating counts in the date range; every rating is always present. */
            'ratings' => [
                /**
                 * Memorization (حفظ) ratings on attendance records.
                 *
                 * @var array{great: int, good: int, mid: int, bad: int, not_memorized: int}
                 *
                 * @example {"great":30,"good":55,"mid":20,"bad":6,"not_memorized":3}
                 */
                'memorization' => $this->ratingCounts($memorizationRatings->all()),
                /**
                 * Overall ratings of repetition (تكرار) sections.
                 *
                 * @var array{great: int, good: int, mid: int, bad: int, not_memorized: int}
                 *
                 * @example {"great":12,"good":40,"mid":15,"bad":4,"not_memorized":1}
                 */
                'repetition' => $this->ratingCounts($repetitionRatings->all()),
            ],
            /**
             * Programs in scope whose dates overlap the range, with session progress ("33/39 حصة").
             * `sessions_total` excludes canceled sessions.
             *
             * @var array<int, array{id: int, name: string, category: array{id: int, name: string}|null, start_date: string|null, end_date: string|null, sessions_completed: int, sessions_total: int}>
             *
             * @example [{"id":3,"name":"البرنامج الصيفي الأول","category":{"id":2,"name":"الأشبال"},"start_date":"2026-07-01","end_date":"2026-09-30","sessions_completed":33,"sessions_total":39}]
             */
            'programs' => $this->programs($request, $program),
            /** Top students by memorization %, ties broken by repetition. Same shape as `GET /students` rows. */
            'ranking' => StudentListItemResource::collection($ranking),
        ]]);
    }

    /**
     * Active students in the user's access scope, narrowed by the request filters.
     *
     * @return Builder<Student>
     */
    private function scopedStudents(StatisticsSummaryRequest $request, ?Program $program): Builder
    {
        return $request->user()->constrainQuery(Student::query())
            ->when($request->validated('club_id'), fn (Builder $query, int|string $id) => $query->where('students.club_id', $id))
            ->when($request->validated('category_id'), fn (Builder $query, int|string $id) => $query->where('students.category_id', $id))
            ->when($program, fn (Builder $query) => $query
                ->where('students.club_id', $program->club_id)
                ->where('students.category_id', $program->category_id)
                ->when($program->group_id, fn (Builder $q) => $q->where('students.group_id', $program->group_id)));
    }

    /**
     * Non-canceled sessions in the date range (and program, when given).
     */
    private function scopeSessions(Builder $query, StatisticsSummaryRequest $request, ?Program $program): void
    {
        $query->where('status', '!=', 'canceled')
            ->when($request->validated('from'), fn (Builder $q, string $from) => $q->whereDate('session_date', '>=', $from))
            ->when($request->validated('to'), fn (Builder $q, string $to) => $q->whereDate('session_date', '<=', $to))
            ->when($program, fn (Builder $q) => $q->where('program_id', $program->id));
    }

    /**
     * @return array<int, array{id: int, name: string, category: array{id: int, name: string}|null, start_date: string|null, end_date: string|null, sessions_completed: int, sessions_total: int}>
     */
    private function programs(StatisticsSummaryRequest $request, ?Program $program): array
    {
        return $request->user()->constrainQuery(Program::query())
            ->when($program, fn (Builder $query) => $query->whereKey($program->id))
            ->when($request->validated('club_id'), fn (Builder $query, int|string $id) => $query->where('club_id', $id))
            ->when($request->validated('category_id'), fn (Builder $query, int|string $id) => $query->where('category_id', $id))
            ->when($request->validated('from'), fn (Builder $query, string $from) => $query->whereDate('end_date', '>=', $from))
            ->when($request->validated('to'), fn (Builder $query, string $to) => $query->whereDate('start_date', '<=', $to))
            ->with('category')
            ->withCount([
                'sessions as sessions_total' => fn (Builder $query) => $query->where('status', '!=', 'canceled'),
                'sessions as sessions_completed' => fn (Builder $query) => $query->where('status', 'completed'),
            ])
            ->orderBy('name')
            ->get()
            ->map(fn (Program $item): array => [
                'id' => $item->id,
                'name' => $item->name,
                'category' => $item->category ? ['id' => $item->category->id, 'name' => $item->category->name] : null,
                'start_date' => $item->start_date?->format('Y-m-d'),
                'end_date' => $item->end_date?->format('Y-m-d'),
                'sessions_completed' => (int) $item->sessions_completed,
                'sessions_total' => (int) $item->sessions_total,
            ])
            ->all();
    }

    /**
     * @param  array<string, int|string>  $counts
     * @return array<string, int>
     */
    private function ratingCounts(array $counts): array
    {
        return collect(self::RATINGS)
            ->mapWithKeys(fn (string $rating): array => [$rating => (int) ($counts[$rating] ?? 0)])
            ->all();
    }
}
