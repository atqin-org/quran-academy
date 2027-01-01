<?php

namespace App\Actions\Session;

use App\Models\Attendance;
use App\Models\ProgramSession;
use App\Models\User;

class SetSessionOptionalAction
{
    /**
     * Statuses that use up a session credit: every status except `excused`.
     */
    private const CREDIT_DEDUCTING_STATUSES = Attendance::CREDIT_USING_STATUSES;

    /**
     * Mark a session optional or required. Optional sessions use no credit, so when the value changes the
     * credit of every student already recorded here is refunded or deducted.
     */
    public function execute(ProgramSession $session, bool $isOptional, User $actor): ProgramSession
    {
        if ($session->is_optional !== $isOptional) {
            $this->adjustCredits($session, $isOptional);
        }

        $session->update(['is_optional' => $isOptional]);

        activity('program_session')
            ->performedOn($session)
            ->causedBy($actor)
            ->event('optional_toggled')
            ->withProperties([
                'is_optional' => $isOptional,
                'session_date' => $session->session_date?->format('Y-m-d'),
            ])
            ->log($isOptional
                ? 'تم تحديد الحصة كاختيارية'
                : 'تم إلغاء تحديد الحصة كاختيارية');

        return $session;
    }

    /**
     * Refund (now optional) or deduct (now required) one credit for every student whose recorded status uses one.
     * Students with unlimited sessions are skipped.
     */
    public function adjustCredits(ProgramSession $session, bool $isNowOptional): void
    {
        $deductingAttendances = $session->attendances()
            ->whereIn('status', self::CREDIT_DEDUCTING_STATUSES)
            ->with('student')
            ->get();

        foreach ($deductingAttendances as $attendance) {
            $student = $attendance->student;

            if ($student->hasInfiniteSessions()) {
                continue;
            }

            if ($isNowOptional) {
                $student->addCredit(1);
            } else {
                $student->deductCredit(1);
            }
        }
    }
}
