<?php

namespace App\Http\Controllers;

use App\Actions\Program\CreateProgramAction;
use App\Actions\Program\DeleteProgramAction;
use App\Actions\Program\GenerateProgramSessionsAction;
use App\Actions\Program\UpdateProgramAction;
use App\Models\Category;
use App\Models\Club;
use App\Models\Program;
use App\Models\Student;
use App\Models\Subject;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class ProgramController extends Controller
{
    private const FORBIDDEN_CATEGORY_MESSAGE = 'لا تملك صلاحية على هذا القسم في هذا النادي';

    /**
     * Abort unless the user may access the program's club and category.
     */
    private function authorizeProgramAccess(Program $program): void
    {
        if (! Auth::user()->canViewProgram($program)) {
            abort(403, 'غير مصرح لك بالوصول إلى هذا البرنامج');
        }
    }

    /**
     * Changing a program. A user limited to some groups cannot change a program of the whole class.
     */
    private function authorizeProgramManagement(Program $program): void
    {
        if (! Auth::user()->canManageProgram($program)) {
            abort(403, 'غير مصرح لك بتعديل هذا البرنامج');
        }
    }

    // عرض قائمة البرامج
    public function index(Request $request)
    {
        $perPage = 5;

        $programs = Auth::user()->constrainPrograms(Program::with(['subject', 'club', 'category']))
            ->orderBy('created_at', 'desc')
            ->paginate($perPage)
            ->withQueryString();

        $programs->getCollection()->each(
            fn (Program $program) => $program->setAttribute('can_manage', Auth::user()->canManageProgram($program))
        );

        return Inertia::render('Dashboard/Program/Index', [
            'programs' => $programs,
        ]);
    }

    // نموذج إنشاء برنامج جديد
    public function create()
    {
        return Inertia::render('Dashboard/Program/Create', [
            'subjects' => Subject::all(['id', 'name']),
            'clubs' => Auth::user()->accessibleClubs()->map->only(['id', 'name'])->values(),
            'categories' => Auth::user()->accessibleCategories()->map->only(['id', 'name', 'gender', 'display_name'])->values(),
            'accessMap' => Auth::user()->accessMapForFrontend(),
            'days' => [
                ['value' => 'Sat', 'label' => 'السبت'],
                ['value' => 'Sun', 'label' => 'الأحد'],
                ['value' => 'Mon', 'label' => 'الإثنين'],
                ['value' => 'Tue', 'label' => 'الثلاثاء'],
                ['value' => 'Wed', 'label' => 'الأربعاء'],
                ['value' => 'Thu', 'label' => 'الخميس'],
                ['value' => 'Fri', 'label' => 'الجمعة'],
            ],
        ]);
    }

    // تخزين برنامج جديد
    public function store(Request $request)
    {
        if (! Auth::user()->canAccess((int) $request->input('club_id'), (int) $request->input('category_id'))) {
            return redirect()->back()->withInput()->withErrors(['category_id' => self::FORBIDDEN_CATEGORY_MESSAGE]);
        }

        $days = collect($request->input('days_of_week', []))
            ->pluck('value')
            ->toArray();

        $request->merge(['days_of_week' => $days]);

        (new CreateProgramAction)->executeWithSessions($request->all(), $request->input('sessions', []) ?: [], Auth::user());

        return redirect()->route('programs.index')->with('success', 'تم إنشاء البرنامج بنجاح');
    }

    // عرض تفاصيل برنامج واحد
    public function show(Program $program)
    {
        $this->authorizeProgramAccess($program);

        // A user limited to some groups counts only their own students in a program of the whole class.
        $ownGroupIds = Auth::user()->allowedGroupIds($program->club_id, $program->category_id);

        $program->load([
            'subject',
            'club',
            'category',
            'sessions' => fn ($q) => $q->withCount([
                'attendances' => fn ($attendances) => $attendances
                    ->when($ownGroupIds !== null, fn ($own) => $own->whereIn('group_id', $ownGroupIds)),
            ]),
        ]);
        $now = now();

        $expectedStudents = Student::query()
            ->where('club_id', $program->club_id)
            ->where('category_id', $program->category_id)
            ->when($program->group_id, fn ($q) => $q->where('group_id', $program->group_id))
            ->when($ownGroupIds !== null, fn ($q) => $q->whereIn('group_id', $ownGroupIds))
            ->count();

        $futureSessions = $program->sessions
            ->where('session_date', '>=', $now)
            ->sortBy('session_date')
            ->take(6)
            ->values(); // لإعادة الفهارس من 0

        $oldSessions = $program->sessions
            ->where('session_date', '<', $now)
            ->sortByDesc('session_date')
            ->values(); // الماضي بترتيب تنازلي (الأحدث أولاً)

        $mapSession = function ($session) use ($expectedStudents) {
            return [
                'id' => $session->id,
                'session_date' => $session->session_date?->format('d/m/Y'),
                'start_time' => $session->start_time
                    ? Carbon::parse($session->start_time)->format('H:i')
                    : null,
                'end_time' => $session->end_time
                    ? Carbon::parse($session->end_time)->format('H:i')
                    : null,
                'status' => $session->status,
                'attendance_count' => (int) ($session->attendances_count ?? 0),
                'expected_count' => $expectedStudents,
            ];
        };

        $programData = [
            'id' => $program->id,
            'name' => $program->name,
            'subject_name' => $program->subject->name,
            'club_name' => $program->club->name,
            'category_name' => $program->category->name,
            'start_date' => $program->start_date ? $program->start_date->format('d/m/Y') : null,
            'end_date' => $program->end_date ? $program->end_date->format('d/m/Y') : null,
            'days_of_week' => $program->days_of_week,
            'can_manage' => Auth::user()->canManageProgram($program),

            // الجلسات القادمة
            'future_sessions' => $futureSessions->map($mapSession),

            // الجلسات الماضية
            'old_sessions' => $oldSessions->map($mapSession),
        ];

        return Inertia::render('Dashboard/Program/Show', [
            'program' => $programData,
        ]);
    }

    public function edit(Program $program)
    {
        $this->authorizeProgramManagement($program);

        $program->load('sessions');

        $daysMap = [
            'Mon' => 'الإثنين',
            'Tue' => 'الثلاثاء',
            'Wed' => 'الأربعاء',
            'Thu' => 'الخميس',
            'Fri' => 'الجمعة',
            'Sat' => 'السبت',
            'Sun' => 'الأحد',
        ];

        // نتأكد أن القيمة Array (وليس نص JSON)
        $days = $program->days_of_week;
        if (is_string($days)) {
            $days = json_decode($days, true);
        }

        $formattedDays = collect($days)->map(function ($day) use ($daysMap) {
            return [
                'label' => $daysMap[$day] ?? $day,
                'value' => $day,
            ];
        })->values()->toArray();

        // Format existing sessions for frontend
        $existingSessions = $program->sessions->map(function ($session) {
            return [
                'id' => $session->id,
                'date' => $session->session_date?->format('Y-m-d'),
                'start_time' => $session->start_time
                    ? Carbon::parse($session->start_time)->format('H:i')
                    : null,
                'end_time' => $session->end_time
                    ? Carbon::parse($session->end_time)->format('H:i')
                    : null,
                'status' => $session->status,
            ];
        })->values()->toArray();

        return Inertia::render('Dashboard/Program/Edit', [
            'program' => [
                'id' => $program->id,
                'name' => $program->name,
                'description' => $program->description,
                'subject_id' => $program->subject_id,
                'club_id' => $program->club_id,
                'category_id' => $program->category_id,
                'group_id' => $program->group_id,
                'days_of_week' => $formattedDays,
                'is_active' => (bool) $program->is_active,
                'start_date' => $program->start_date?->format('Y-m-d'),
                'end_date' => $program->end_date?->format('Y-m-d'),
                'sessions' => $existingSessions,
            ],
            'subjects' => Subject::all(['id', 'name']),
            'clubs' => Auth::user()->accessibleClubs()->map->only(['id', 'name'])->values(),
            'categories' => Auth::user()->accessibleCategories()->map->only(['id', 'name', 'gender', 'display_name'])->values(),
            'accessMap' => Auth::user()->accessMapForFrontend(),
        ]);
    }

    // تحديث برنامج
    public function update(Request $request, Program $program)
    {
        $this->authorizeProgramManagement($program);

        if (! Auth::user()->canAccess((int) $request->input('club_id', $program->club_id), (int) $request->input('category_id', $program->category_id))) {
            return redirect()->back()->withInput()->withErrors(['category_id' => self::FORBIDDEN_CATEGORY_MESSAGE]);
        }

        $days = collect($request->input('days_of_week', []))
            ->pluck('value')
            ->toArray();

        $request->merge(['days_of_week' => $days]);

        // Sessions that already have attendance are preserved (deleting them would cascade-delete attendance).
        (new UpdateProgramAction(new GenerateProgramSessionsAction))->execute(
            $program,
            $request->only(['name', 'subject_id', 'club_id', 'category_id', 'group_id', 'days_of_week', 'start_date', 'end_date']),
            $request->input('sessions', []) ?: [],
            Auth::user(),
        );

        return redirect()->route('programs.index')->with('success', 'تم تحديث البرنامج بنجاح');
    }

    // حذف برنامج
    public function destroy(Program $program)
    {
        $this->authorizeProgramManagement($program);

        (new DeleteProgramAction)->execute($program, Auth::user());

        return redirect()->route('programs.index')->with('success', 'تم حذف البرنامج بنجاح');
    }
}
