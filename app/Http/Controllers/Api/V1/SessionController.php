<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Session\CancelSessionAction;
use App\Actions\Session\CreateSessionAction;
use App\Actions\Session\SetSessionOptionalAction;
use App\Actions\Session\UpdateSessionAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ListSessionsRequest;
use App\Http\Requests\Api\V1\SetSessionOptionalRequest;
use App\Http\Requests\Api\V1\StoreSessionRequest;
use App\Http\Requests\Api\V1\UpdateSessionRequest;
use App\Http\Resources\V1\SessionResource;
use App\Http\Resources\V1\SessionSheetResource;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Student;
use App\Models\User;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\PathParameter;
use Illuminate\Http\JsonResponse;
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
            ->whereHas('program', fn ($query) => $user->constrainPrograms($query))
            ->with(['program.club', 'program.category', 'program.group'])
            ->withCount(['attendances' => fn ($query) => $user->constrainAttendances($query)])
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
            ->mapWithKeys(fn (Program $program): array => [$program->id => self::expectedStudentsCount($program, $user)]);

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
        $this->authorizeSession($request, $session);

        $session->load(['program.club', 'program.category', 'program.group']);
        $session->setRelation('sheetStudents', $session->sheetQuery($request->user())->get());

        return new SessionSheetResource($session);
    }

    /**
     * Add a session to a program.
     *
     * An extra (exceptional) session outside the program's weekly days. For users who may change the program
     * (`program.can_manage`).
     */
    #[PathParameter('program', 'Program id.', example: 3)]
    public function store(StoreSessionRequest $request, Program $program, CreateSessionAction $createSession): JsonResponse
    {
        abort_unless($request->user()->canManageProgram($program), 403, 'غير مصرح لك بتعديل هذا البرنامج');

        $session = $createSession->execute(
            $program,
            $request->validated('session_date'),
            $request->validated('start_time'),
            $request->validated('end_time'),
            $request->user(),
        );

        return $this->resource($request, $session)->response()->setStatusCode(201);
    }

    /**
     * Change a session's date and time.
     *
     * Send all three fields; a time left out is cleared. Recorded attendance stays with the session.
     */
    #[PathParameter('session', 'Session id.', example: 157)]
    public function update(UpdateSessionRequest $request, ProgramSession $session, UpdateSessionAction $updateSession): SessionResource
    {
        $this->authorizeSessionManagement($request, $session);

        $updateSession->execute(
            $session,
            $request->validated('session_date'),
            $request->validated('start_time'),
            $request->validated('end_time'),
            $request->user(),
        );

        return $this->resource($request, $session);
    }

    /**
     * Cancel a session.
     *
     * Sets its status to `canceled`. Recorded attendance and credits are left as they are.
     */
    #[PathParameter('session', 'Session id.', example: 157)]
    public function cancel(Request $request, ProgramSession $session, CancelSessionAction $cancelSession): SessionResource
    {
        $this->authorizeSessionManagement($request, $session);

        $cancelSession->execute($session, $request->user());

        return $this->resource($request, $session);
    }

    /**
     * Mark a session optional or required.
     *
     * An optional session uses no credit. When the value changes, every student already recorded here with a
     * status that uses a credit gets it back (now optional) or loses it (now required).
     */
    #[PathParameter('session', 'Session id.', example: 157)]
    public function optional(SetSessionOptionalRequest $request, ProgramSession $session, SetSessionOptionalAction $setOptional): SessionResource
    {
        $this->authorizeSessionManagement($request, $session);

        $setOptional->execute($session, $request->boolean('is_optional'), $request->user());

        return $this->resource($request, $session);
    }

    private function authorizeSession(Request $request, ProgramSession $session): void
    {
        $program = $session->program;

        abort_unless($request->user()->canViewProgram($program), 403, 'غير مصرح لك بالوصول إلى هذه الحصة');
    }

    /**
     * Changing the session itself. A user limited to some groups cannot change a session of the whole class.
     */
    private function authorizeSessionManagement(Request $request, ProgramSession $session): void
    {
        abort_unless($request->user()->canManageProgram($session->program), 403, 'غير مصرح لك بتعديل هذه الحصة');
    }

    private function resource(Request $request, ProgramSession $session): SessionResource
    {
        $user = $request->user();

        $session = ProgramSession::query()
            ->with(['program.club', 'program.category', 'program.group'])
            ->withCount(['attendances' => fn ($query) => $user->constrainAttendances($query)])
            ->findOrFail($session->id);

        $session->setAttribute('expected_count', self::expectedStudentsCount($session->program, $user));

        return new SessionResource($session);
    }

    /**
     * Students the program expects. For a viewer limited to some groups of the class, only their own.
     */
    public static function expectedStudentsCount(Program $program, ?User $viewer = null): int
    {
        $viewerGroupIds = $viewer?->allowedGroupIds($program->club_id, $program->category_id);

        return Student::query()
            ->where('club_id', $program->club_id)
            ->where('category_id', $program->category_id)
            ->when($program->group_id, fn ($query) => $query->where('group_id', $program->group_id))
            ->when($viewerGroupIds !== null, fn ($query) => $query->whereIn('group_id', $viewerGroupIds))
            ->count();
    }
}
