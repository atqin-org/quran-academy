<?php

namespace App\Actions\Session;

use App\Models\ProgramSession;
use App\Models\User;

class CancelSessionAction
{
    /**
     * Mark a session as canceled. Recorded attendance is kept.
     */
    public function execute(ProgramSession $session, User $actor): ProgramSession
    {
        $session->update(['status' => 'canceled']);

        activity('program_session')
            ->performedOn($session)
            ->causedBy($actor)
            ->event('cancelled')
            ->withProperties([
                'program_id' => $session->program_id,
                'session_date' => $session->session_date?->format('Y-m-d'),
            ])
            ->log("تم إلغاء الحصة: {$session->session_date?->format('Y-m-d')}");

        return $session;
    }
}
