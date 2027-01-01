<?php

namespace App\Actions\Program;

use App\Models\Program;
use App\Models\User;

class DeleteProgramAction
{
    /**
     * Delete the program. Its sessions and their attendance go with it (database cascade).
     */
    public function execute(Program $program, User $actor): void
    {
        $programName = $program->name;
        $programId = $program->id;

        $program->delete();

        activity('program')
            ->causedBy($actor)
            ->event('deleted')
            ->withProperties([
                'program_id' => $programId,
                'program_name' => $programName,
            ])
            ->log("تم حذف البرنامج: {$programName}");
    }
}
