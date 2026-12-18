<?php

namespace App\Actions\Attendance;

use App\Models\Attendance;
use App\Models\Hizb;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\Student;
use App\Models\Thoman;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class RecordAttendanceAction
{
    /**
     * Statuses that should deduct credits (all except 'excused' which is absent excused)
     */
    private const CREDIT_DEDUCTING_STATUSES = ['present', 'absent', 'late_excused', 'kicked'];

    /**
     * Statuses for which memorization (حفظ) can be recorded and advances the student's envelope.
     */
    public const MEMORIZATION_STATUSES = ['present', 'late_excused'];

    /**
     * Attendance columns a caller may write besides the status.
     */
    private const ATTRIBUTE_KEYS = ['hizb_id', 'thoman_id', 'excusedReason', 'memorization_rating', 'memorization_remark'];

    private const MEMORIZATION_KEYS = ['hizb_id', 'thoman_id', 'memorization_rating', 'memorization_remark'];

    /**
     * Record or change a student's status for a session.
     *
     * Only the keys present in $attributes are written; omitted columns keep
     * their stored value (pass an explicit null to clear one).
     *
     * @param  array{hizb_id?:int|null, thoman_id?:int|null, excusedReason?:string|null, memorization_rating?:string|null, memorization_remark?:string|null}  $attributes
     */
    public function execute(ProgramSession $session, Student $student, string $status, array $attributes = []): Attendance
    {
        $attributes = Arr::only($attributes, self::ATTRIBUTE_KEYS);

        try {
            return DB::transaction(function () use ($session, $student, $status, $attributes) {
                $previousStatus = $session->attendances()
                    ->where('student_id', $student->id)
                    ->value('status');

                $attendance = $session->attendances()->updateOrCreate(
                    ['student_id' => $student->id],
                    ['status' => $status, 'group_id' => $student->group_id] + $attributes,
                );

                $creditDeducted = $this->handleCreditDeduction($session, $student, $status, $previousStatus);

                if (array_key_exists('hizb_id', $attributes)) {
                    $this->advanceEnvelope($student, $attendance);
                }

                $session->markCompleted();

                Log::info('Attendance saved/updated', [
                    'id' => $attendance->id,
                    'student_id' => $student->id,
                    'status' => $attendance->status,
                    'hizb_id' => $attendance->hizb_id,
                    'thoman_id' => $attendance->thoman_id,
                    'excusedReason' => $attendance->excusedReason,
                    'credit_deducted' => $creditDeducted,
                ]);

                return $attendance;
            });
        } catch (\Throwable $e) {
            Log::error('Failed to record attendance', [
                'session_id' => $session->id,
                'student_id' => $student->id,
                'error' => $e->getMessage(),
            ]);

            throw $e;
        }
    }

    /**
     * Undo a status recorded by mistake: the attendance row is removed and the
     * credit it took is given back, as if the student had never been marked.
     *
     * Refused once memorization or repetition is recorded for the student in
     * this session, so recitation is never left without a status.
     *
     * @return bool False when there was nothing to clear.
     *
     * @throws ValidationException
     */
    public function clear(ProgramSession $session, Student $student): bool
    {
        return DB::transaction(function () use ($session, $student) {
            $attendance = $session->attendances()->where('student_id', $student->id)->first();

            if (! $attendance) {
                return false;
            }

            $hasRecitation = $attendance->memorization_rating !== null
                || Repetition::query()->where('session_id', $session->id)->where('student_id', $student->id)->exists();

            if ($hasRecitation) {
                throw ValidationException::withMessages([
                    'status' => 'لا يمكن إلغاء الحالة بعد تسجيل الحفظ أو التكرار. غيّر الحالة بدلًا من ذلك.',
                ]);
            }

            $previousStatus = $attendance->status;
            $attendance->delete();

            $creditRefunded = $this->handleCreditDeduction($session, $student, null, $previousStatus);

            Log::info('Attendance cleared', [
                'session_id' => $session->id,
                'student_id' => $student->id,
                'previous_status' => $previousStatus,
                'credit_refunded' => $creditRefunded,
            ]);

            return true;
        });
    }

    /**
     * Record memorization (حفظ) on an existing attendance row without touching its status.
     *
     * @param  array{hizb_id?:int|null, thoman_id?:int|null, memorization_rating?:string|null, memorization_remark?:string|null}  $attributes
     *
     * @throws ValidationException
     */
    public function recordMemorization(ProgramSession $session, Student $student, array $attributes): Attendance
    {
        $attributes = Arr::only($attributes, self::MEMORIZATION_KEYS);

        $attendance = $session->attendances()->where('student_id', $student->id)->first();

        if (! $attendance || ! in_array($attendance->status, self::MEMORIZATION_STATUSES, true)) {
            throw ValidationException::withMessages([
                'status' => 'يجب تسجيل الطالب حاضرًا قبل تسجيل الحفظ',
            ]);
        }

        $this->guardThomanBelongsToHizb($attributes['hizb_id'] ?? null, $attributes['thoman_id'] ?? null);

        return DB::transaction(function () use ($session, $student, $attendance, $attributes) {
            $attendance->update($attributes);

            if (array_key_exists('hizb_id', $attributes)) {
                $this->advanceEnvelope($student, $attendance);
            }

            $session->markCompleted();

            return $attendance;
        });
    }

    /**
     * Push the student's memorized envelope forward to this attendance's hizb.
     */
    private function advanceEnvelope(Student $student, Attendance $attendance): void
    {
        if (! $attendance->hizb_id || ! in_array($attendance->status, self::MEMORIZATION_STATUSES, true)) {
            return;
        }

        $hizbNumber = Hizb::query()->whereKey($attendance->hizb_id)->value('number');

        if ($hizbNumber !== null) {
            $student->updateLastHizbForCurrentDirection((int) $hizbNumber);
        }
    }

    /**
     * @throws ValidationException
     */
    private function guardThomanBelongsToHizb(int|string|null $hizbId, int|string|null $thomanId): void
    {
        if ($thomanId === null) {
            return;
        }

        $thomanHizbId = Thoman::query()->whereKey($thomanId)->value('hizb_id');

        if ($hizbId === null || (int) $thomanHizbId !== (int) $hizbId) {
            throw ValidationException::withMessages([
                'thoman_id' => 'الثمن لا ينتمي إلى الحزب المختار',
            ]);
        }
    }

    /**
     * Handle credit deduction based on status change. A null new status means the record is being cleared.
     */
    private function handleCreditDeduction(
        ProgramSession $session,
        Student $student,
        ?string $newStatus,
        ?string $previousStatus
    ): bool {
        // Skip if session is optional
        if ($session->is_optional) {
            return false;
        }

        // Determine if we need to deduct or refund
        $wasDeducting = $previousStatus && in_array($previousStatus, self::CREDIT_DEDUCTING_STATUSES);
        $shouldDeduct = $newStatus !== null && in_array($newStatus, self::CREDIT_DEDUCTING_STATUSES);

        if ($shouldDeduct && ! $wasDeducting) {
            // New deducting status - deduct credit
            return $student->deductCredit(1);
        } elseif (! $shouldDeduct && $wasDeducting) {
            // Changed from deducting to non-deducting - refund credit
            // Only refund if student doesn't have infinite sessions
            if (! $student->hasInfiniteSessions()) {
                $student->addCredit(1);

                return true;
            }
        }

        // If both are deducting or both are non-deducting, no change needed
        return false;
    }
}
