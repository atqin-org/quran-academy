<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ListSessionsRequest;
use App\Http\Resources\V1\SessionResource;
use App\Http\Resources\V1\SessionSheetResource;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Student;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\PathParameter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

#[Group('Sessions')]
class SessionController extends Controller
{
    /**
     * List sessions.
     *
     * Sessions across every program the user can access, paginated. Canceled sessions are excluded unless
     * `include_canceled` is true.
     *
     * `meta.server_time` is the server's local time (no offset, same clock as `start_time`/`end_time`), so the
     * app can tell which session is running now, next, upcoming or past without trusting the phone's clock.
     * Typical home-screen call: `?from=<today>&order=asc` for upcoming and `?to=<yesterday>&order=desc` for history.
     */
    public function index(ListSessionsRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $order = $request->validated('order', 'asc');

        $sessions = ProgramSession::query()
            ->whereHas('program', fn ($query) => $user->constrainQuery($query))
            ->with(['program.club', 'program.category', 'program.group'])
            ->withCount('attendances')
            ->unless($request->boolean('include_canceled'), fn ($query) => $query->where('status', '!=', 'canceled'))
            ->when($request->validated('from'), fn ($query, $from) => $query->whereDate('session_date', '>=', $from))
            ->when($request->validated('to'), fn ($query, $to) => $query->whereDate('session_date', '<=', $to))
            ->when($request->validated('program_id'), fn ($query, $programId) => $query->where('program_id', $programId))
            ->orderBy('session_date', $order)
            ->orderBy('start_time', $order)
            ->orderBy('id', $order)
            ->paginate($request->integer('per_page', 20));

        $expectedCounts = $sessions->getCollection()
            ->pluck('program')
            ->unique('id')
            ->mapWithKeys(fn (Program $program): array => [$program->id => $this->expectedStudentsCount($program)]);

        $sessions->getCollection()->each(
            fn (ProgramSession $session) => $session->setAttribute('expected_count', $expectedCounts[$session->program_id])
        );

        return SessionResource::collection($sessions)->additional([
            'meta' => [
                /**
                 * Server local time, `Y-m-d\TH:i:s` without offset.
                 *
                 * @example 2026-08-16T14:00:00
                 */
                'server_time' => now()->format('Y-m-d\TH:i:s'),
            ],
        ]);
    }

    /**
     * Session attendance sheet.
     *
     * The session and its roster, sorted by first name. The roster is every active student of the program's
     * club + category (+ group), plus anyone who already has a status here, even if they have since moved,
     * left or been archived (`is_deleted: true`).
     *
     * Each student carries their status for this session, their memorization envelope (restrict the repetition
     * hizb picker to it), their credits and this session's repetition sections. The same list is the one to
     * pick a classmate listener from. Opening a sheet does not change the session's status.
     */
    #[PathParameter('session', 'Session id, from `GET /sessions`.', example: 157)]
    public function show(Request $request, ProgramSession $session): SessionSheetResource
    {
        $program = $session->program;

        abort_unless(
            $request->user()->canAccess($program->club_id, $program->category_id),
            403,
            'غير مصرح لك بالوصول إلى هذه الحصة'
        );

        $session->load(['program.club', 'program.category', 'program.group']);
        $session->setRelation('sheetStudents', $session->sheetQuery()->get());

        return new SessionSheetResource($session);
    }

    private function expectedStudentsCount(Program $program): int
    {
        return Student::query()
            ->where('club_id', $program->club_id)
            ->where('category_id', $program->category_id)
            ->when($program->group_id, fn ($query) => $query->where('group_id', $program->group_id))
            ->count();
    }
}
