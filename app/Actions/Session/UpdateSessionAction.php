<?php

namespace App\Actions\Session;

use App\Models\ProgramSession;
use App\Models\User;

class UpdateSessionAction
{
    /**
     * Change a session's date and time.
     */
    public function execute(ProgramSession $session, string $sessionDate, ?string $startTime, ?string $endTime, User $actor): ProgramSession
    {
        $oldData = [
            'session_date' => $session->session_date?->format('Y-m-d'),
            'start_time' => $session->start_time,
            'end_time' => $session->end_time,
        ];

        $session->update([
            'session_date' => $sessionDate,
            'start_time' => $startTime,
            'end_time' => $endTime,
        ]);

        activity('program_session')
            ->performedOn($session)
            ->causedBy($actor)
            ->event('updated')
            ->withProperties([
                'program_id' => $session->program_id,
                'old' => $oldData,
                'new' => [
                    'session_date' => $sessionDate,
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                ],
            ])
            ->log("تم تحديث الحصة: {$sessionDate}");

        return $session;
    }
}
