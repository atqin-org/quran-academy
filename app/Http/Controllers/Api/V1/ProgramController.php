<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Program\CreateProgramAction;
use App\Actions\Program\DeleteProgramAction;
use App\Actions\Program\UpdateProgramAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreProgramRequest;
use App\Http\Requests\Api\V1\UpdateProgramRequest;
use App\Http\Resources\V1\ProgramResource;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Subject;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\PathParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

#[Group('Sessions', 'Programs, the sessions they schedule, and each session\'s attendance sheet.', weight: 3)]
class ProgramController extends Controller
{
    /**
     * List programs.
     *
     * Every program the user can access, sorted by name. Not paginated. Use the `id`s as the
     * `program_id` filter of `GET /sessions` and `GET /statistics/summary` (the filter chips on the home screen).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $programs = $request->user()
            ->constrainPrograms(Program::query())
            ->with(['subject', 'club', 'category', 'group'])
            ->withCount('sessions')
            ->orderBy('name')
            ->get();

        return ProgramResource::collection($programs);
    }

    /**
     * List subjects.
     *
     * What a program can teach, for the program form.
     */
    #[Group('Reference data')]
    public function subjects(): JsonResponse
    {
        return response()->json([
            /**
             * @var array<int, array{id: int, name: string}>
             *
             * @example [{"id":1,"name":"القرآن الكريم"}]
             */
            'data' => Subject::query()->orderBy('id')->get(['id', 'name'])
                ->map(fn (Subject $subject): array => ['id' => $subject->id, 'name' => $subject->name]),
        ]);
    }

    /**
     * Program detail.
     *
     * The program with every one of its sessions, oldest first, each with its attendance count.
     */
    #[PathParameter('program', 'Program id.', example: 3)]
    public function show(Request $request, Program $program): ProgramResource
    {
        $this->authorizeProgram($request, $program);

        return $this->detail($request, $program);
    }

    /**
     * Create a program.
     *
     * Same rules as the web form: the user must have access to the club and category. Send `sessions` to
     * choose the exact dates and times; leave it out to get one session on every chosen day of the period.
     */
    public function store(StoreProgramRequest $request, CreateProgramAction $createProgram): JsonResponse
    {
        $this->authorizeClass($request, $request->integer('club_id'), $request->integer('category_id'));

        $program = $createProgram->executeWithSessions($request->programData(), $request->sessions(), $request->user());

        return $this->detail($request, $program)->response()->setStatusCode(201);
    }

    /**
     * Update a program.
     *
     * Send the whole form. Sessions are matched by date: a listed date is kept (its time updated) or added, a
     * date that is not listed is removed unless the session is completed or has attendance.
     */
    #[PathParameter('program', 'Program id.', example: 3)]
    public function update(UpdateProgramRequest $request, Program $program, UpdateProgramAction $updateProgram): ProgramResource
    {
        $this->authorizeProgramManagement($request, $program);
        $this->authorizeClass($request, $request->integer('club_id'), $request->integer('category_id'));

        $updateProgram->execute($program, $request->programData(), $request->sessions(), $request->user());

        return $this->detail($request, $program);
    }

    /**
     * Delete a program.
     *
     * Permanent. The program's sessions and everything recorded in them (attendance, memorization, repetition)
     * are deleted with it.
     */
    #[PathParameter('program', 'Program id.', example: 3)]
    public function destroy(Request $request, Program $program, DeleteProgramAction $deleteProgram): JsonResponse
    {
        $this->authorizeProgramManagement($request, $program);

        $deleteProgram->execute($program, $request->user());

        return response()->json([
            /** @example تم حذف البرنامج بنجاح */
            'message' => 'تم حذف البرنامج بنجاح',
        ]);
    }

    private function authorizeProgram(Request $request, Program $program): void
    {
        abort_unless($request->user()->canViewProgram($program), 403, 'غير مصرح لك بالوصول إلى هذا البرنامج');
    }

    /**
     * Changing a program. A user limited to some groups cannot change a program of the whole class.
     */
    private function authorizeProgramManagement(Request $request, Program $program): void
    {
        abort_unless($request->user()->canManageProgram($program), 403, 'غير مصرح لك بتعديل هذا البرنامج');
    }

    private function authorizeClass(Request $request, ?int $clubId, ?int $categoryId): void
    {
        abort_unless($request->user()->canAccess($clubId, $categoryId), 403, 'لا تملك صلاحية على هذا القسم في هذا النادي');
    }

    private function detail(Request $request, Program $program): ProgramResource
    {
        $user = $request->user();

        $program = Program::query()
            ->with([
                'subject',
                'club',
                'category',
                'group',
                'sessions' => fn ($query) => $query
                    ->withCount(['attendances' => fn ($attendances) => $user->constrainAttendances($attendances)])
                    ->orderBy('session_date')
                    ->orderBy('start_time')
                    ->orderBy('id'),
            ])
            ->findOrFail($program->id);

        $expected = SessionController::expectedStudentsCount($program, $user);
        $program->sessions->each(fn (ProgramSession $session) => $session->setAttribute('expected_count', $expected));

        return new ProgramResource($program);
    }
}
