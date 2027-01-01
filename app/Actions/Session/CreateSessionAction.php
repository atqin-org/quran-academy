<?php

namespace App\Actions\Session;

use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\User;
use Carbon\Carbon;

class CreateSessionAction
{
    /**
     * Add an extra (exceptional) session to a program.
     */
    public function execute(Program $program, string $sessionDate, ?string $startTime, ?string $endTime, User $actor): ProgramSession
    {
        $session = ProgramSession::create([
            'program_id' => $program->id,
            'session_date' => Carbon::parse($sessionDate)->toDateString(),
            'start_time' => $startTime,
            'end_time' => $endTime,
            'status' => 'scheduled',
        ]);

        activity('program_session')
            ->performedOn($session)
            ->causedBy($actor)
            ->event('created')
            ->withProperties([
                'program_id' => $program->id,
                'session_date' => $sessionDate,
                'start_time' => $startTime,
                'end_time' => $endTime,
                'type' => 'exceptional',
            ])
            ->log("تم إنشاء حصة استثنائية: {$sessionDate}");

        return $session;
    }
}
