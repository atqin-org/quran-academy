<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Attendance\RecordAttendanceAction;
use App\Actions\Repetition\RecordRepetitionsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\UpdateAttendanceStatusRequest;
use App\Http\Requests\Api\V1\UpdateMemorizationRequest;
use App\Http\Requests\Api\V1\UpdateRepetitionsRequest;
use App\Http\Resources\V1\SessionStudentResource;
use App\Models\ProgramSession;
use App\Models\Student;
use Dedoc\Scramble\Attributes\BodyParameter;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\PathParameter;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Per-student writes on a session's attendance sheet. Each call returns the
 * student as it now appears on the sheet.
 */
#[Group('Attendance', 'Per-student writes on a session\'s sheet: status, memorization (حفظ) and repetition (تكرار). The app saves each tap immediately; every call returns the updated sheet student, including credits.', weight: 4)]
class SessionStudentController extends Controller
{
    /**
     * Set attendance status.
     *
     * Creates or changes the student's status for this session. Memorization fields are left untouched, and
     * `reason` is replaced (omit it to clear it).
     *
     * Credits: `present`, `late_excused`, `absent` and `kicked` use one credit; `excused` does not. Changing
     * between a credit-using and a non-credit status uses or refunds that credit. Optional sessions and unlimited
     * subscriptions never touch credits.
     *
     * The first status recorded marks a scheduled session `completed`. A status cannot be removed once recorded,
     * only changed.
     *
     * @throws ValidationException
     */
    #[PathParameter('session', 'Session id.', example: 157)]
    #[PathParameter('student', 'Student id, from the session sheet. Archived students on the sheet are accepted.', example: 1)]
    #[Response(422, 'Invalid status, or the student is not on this session\'s roster.', examples: [
        ['message' => 'الطالب غير مسجل في هذه الحصة', 'errors' => ['student_id' => ['الطالب غير مسجل في هذه الحصة']]],
    ])]
    public function updateStatus(UpdateAttendanceStatusRequest $request, ProgramSession $session, Student $student): SessionStudentResource
    {
        $this->authorizeSheet($request, $session, $student);

        $status = $request->validated('status');

        (new RecordAttendanceAction)->execute($session, $student, $status, [
            'excusedReason' => $request->validated('reason'),
        ]);

        activity('attendance')
            ->performedOn($session)
            ->causedBy($request->user())
            ->event('recorded')
            ->withProperties([
                'student_id' => $student->id,
                'student_name' => $student->first_name.' '.$student->last_name,
                'status' => $status,
                'session_id' => $session->id,
                'session_date' => $session->session_date?->format('Y-m-d'),
                'source' => 'api',
            ])
            ->log("تم تسجيل الحضور: {$student->first_name} - {$status}");

        return $this->sheetStudent($session, $student);
    }

    /**
     * Record memorization.
     *
     * Sets what the student memorized (حفظ) in this session: hizb, thumn, rating and remark. All four fields are
     * replaced; send `null` to clear the optional ones. The status is left untouched.
     *
     * The student must already be marked `present` or `late_excused` here (422 on `status` otherwise), so
     * disable the memorization buttons until such a status is set. The thumn must belong to the hizb.
     *
     * The student's memorized envelope grows in their current direction when this hizb is beyond it
     * (higher for `ascending`, lower for `descending`); it never shrinks.
     *
     * @throws ValidationException
     */
    /**
     * Clear a status
     *
     * Undoes a status picked by mistake: the student goes back to "not recorded" and the
     * session credit the status took is returned. Refused once memorization or repetition
     * is recorded for the student in this session. Clearing a student with no status is not an error.
     */
    #[PathParameter('session', 'Session id.', example: 157)]
    #[PathParameter('student', 'Student id, from the session sheet.', example: 1)]
    #[Response(422, 'Memorization or repetition is already recorded, or the student is not on the roster.', examples: [
        ['message' => 'لا يمكن إلغاء الحالة بعد تسجيل الحفظ أو التكرار. غيّر الحالة بدلًا من ذلك.', 'errors' => ['status' => ['لا يمكن إلغاء الحالة بعد تسجيل الحفظ أو التكرار. غيّر الحالة بدلًا من ذلك.']]],
    ])]
    public function clearStatus(Request $request, ProgramSession $session, Student $student): SessionStudentResource
    {
        $this->authorizeSheet($request, $session, $student);

        if ((new RecordAttendanceAction)->clear($session, $student)) {
            activity('attendance')
                ->performedOn($session)
                ->causedBy($request->user())
                ->event('cleared')
                ->withProperties([
                    'student_id' => $student->id,
                    'student_name' => $student->first_name.' '.$student->last_name,
                    'session_id' => $session->id,
                    'session_date' => $session->session_date?->format('Y-m-d'),
                    'source' => 'api',
                ])
                ->log("تم إلغاء تسجيل الحضور: {$student->first_name}");
        }

        return $this->sheetStudent($session, $student);
    }

    #[PathParameter('session', 'Session id.', example: 157)]
    #[PathParameter('student', 'Student id, from the session sheet.', example: 1)]
    #[Response(422, 'No present / late status yet, thumn outside the hizb, or the student is not on the roster.', examples: [
        ['message' => 'يجب تسجيل الطالب حاضرًا قبل تسجيل الحفظ', 'errors' => ['status' => ['يجب تسجيل الطالب حاضرًا قبل تسجيل الحفظ']]],
        ['message' => 'الثمن لا ينتمي إلى الحزب المختار', 'errors' => ['thoman_id' => ['الثمن لا ينتمي إلى الحزب المختار']]],
    ])]
    public function updateMemorization(UpdateMemorizationRequest $request, ProgramSession $session, Student $student): SessionStudentResource
    {
        $this->authorizeSheet($request, $session, $student);

        (new RecordAttendanceAction)->recordMemorization($session, $student, [
            'hizb_id' => $request->validated('hizb_id'),
            'thoman_id' => $request->validated('thoman_id'),
            'memorization_rating' => $request->validated('rating'),
            'memorization_remark' => $request->validated('remark'),
        ]);

        activity('attendance')
            ->performedOn($session)
            ->causedBy($request->user())
            ->event('memorization_recorded')
            ->withProperties([
                'student_id' => $student->id,
                'hizb_id' => $request->validated('hizb_id'),
                'thoman_id' => $request->validated('thoman_id'),
                'rating' => $request->validated('rating'),
                'source' => 'api',
            ])
            ->log("تم تسجيل الحفظ: {$student->first_name}");

        return $this->sheetStudent($session, $student);
    }

    /**
     * Save repetitions.
     *
     * Replaces **all** of this student's repetition sections (تكرار) for the session with the ones sent; send
     * an empty `sections` array to clear them. Unlike attendance, this does not use credits.
     *
     * Each section is one tested hizb with exactly one listener (المستظهر): a supervisor (`tester_user_id`) or a
     * classmate on the same roster (`tester_student_id`, never the student themselves). Rules checked:
     *
     * - the hizb is inside the student's memorized envelope (`memorization` on the sheet). A student with no
     *   envelope at all cannot have repetitions, so disable the button for them;
     * - each thumn belongs to its section's hizb, at most 8 per section;
     * - a thumn not listed is "skipped"; `mistakes_count` and `note` are kept only for `bad` results.
     *
     * @throws ValidationException
     */
    #[PathParameter('session', 'Session id.', example: 157)]
    #[PathParameter('student', 'The tested student\'s id, from the session sheet.', example: 1)]
    #[BodyParameter('sections', 'Every section for this student in this session. Replaces what was saved before.', type: 'array', example: [[
        'hizb_id' => 1,
        'tester_user_id' => 12,
        'tester_student_id' => null,
        'overall_rating' => 'good',
        'remark' => null,
        'thumns' => [
            ['thoman_id' => 1, 'result' => 'good'],
            ['thoman_id' => 2, 'result' => 'bad', 'mistakes_count' => 1, 'note' => 'نسيان آية 12'],
        ],
    ]])]
    #[BodyParameter('sections.*.hizb_id', 'Tested hizb id (from `GET /quran/ahzab`). Must be inside the student\'s memorized envelope.', type: 'integer', example: 1)]
    #[BodyParameter('sections.*.tester_user_id', 'Supervisor who listened. Required when `tester_student_id` is empty.', type: 'integer', example: 12)]
    #[BodyParameter('sections.*.tester_student_id', 'Classmate who listened. Must be on this session\'s roster and not the tested student. Required when `tester_user_id` is empty.', type: 'integer', example: null)]
    #[BodyParameter('sections.*.overall_rating', 'Rating of the whole section: `great`, `good`, `mid`, `bad` or `not_memorized`.', required: false, type: 'string', example: 'good')]
    #[BodyParameter('sections.*.remark', 'Supervisor\'s remark, up to 1000 characters.', required: false, type: 'string', example: 'أداء جيد مع بعض التردد')]
    #[BodyParameter('sections.*.thumns', 'Tested athman of this hizb, at most 8. Omitted athman are skipped.', required: false, type: 'array')]
    #[BodyParameter('sections.*.thumns.*.thoman_id', 'Thumn id. Must belong to the section\'s hizb.', type: 'integer', example: 2)]
    #[BodyParameter('sections.*.thumns.*.result', '`good` (✓) or `bad` (✗).', type: 'string', example: 'bad')]
    #[BodyParameter('sections.*.thumns.*.mistakes_count', 'Number of mistakes, 0–999. Kept only for `bad`.', required: false, type: 'integer', example: 1)]
    #[BodyParameter('sections.*.thumns.*.note', 'Note on the mistake, up to 500 characters. Kept only for `bad`.', required: false, type: 'string', example: 'نسيان آية 12')]
    #[Response(422, 'Validation or business-rule failure, keyed by dotted path.', examples: [
        ['message' => 'الحزب خارج نطاق ما حفظه الطالب', 'errors' => ['sections.0.hizb_id' => ['الحزب خارج نطاق ما حفظه الطالب']]],
        ['message' => 'الثمن لا ينتمي إلى الحزب المختار', 'errors' => ['sections.0.thumns.1.thoman_id' => ['الثمن لا ينتمي إلى الحزب المختار']]],
        ['message' => 'المستظهر غير مسجل في هذه الحصة', 'errors' => ['sections.0.tester_student_id' => ['المستظهر غير مسجل في هذه الحصة']]],
    ])]
    public function updateRepetitions(UpdateRepetitionsRequest $request, ProgramSession $session, Student $student): SessionStudentResource
    {
        $this->authorizeSheet($request, $session, $student);

        (new RecordRepetitionsAction)->execute($session, $student, $request->validated('sections'));

        return $this->sheetStudent($session, $student);
    }

    /**
     * @throws ValidationException
     */
    private function authorizeSheet(Request $request, ProgramSession $session, Student $student): void
    {
        $program = $session->program;

        abort_unless(
            $request->user()->canAccess($program->club_id, $program->category_id),
            403,
            'غير مصرح لك بالوصول إلى هذه الحصة'
        );

        if (! $session->hasOnRoster($student)) {
            throw ValidationException::withMessages(['student_id' => 'الطالب غير مسجل في هذه الحصة']);
        }
    }

    private function sheetStudent(ProgramSession $session, Student $student): SessionStudentResource
    {
        return new SessionStudentResource(
            $session->sheetQuery()->whereKey($student->id)->firstOrFail()
        );
    }
}
