<?php

namespace App\Actions\Student;

use App\Models\Student;
use App\Models\User;

class ArchiveStudentAction
{
    /**
     * Move the student to the archive (soft delete). Their records are kept.
     */
    public function execute(Student $student, User $actor): void
    {
        $student->delete();

        activity('student')
            ->performedOn($student)
            ->causedBy($actor)
            ->event('archived')
            ->withProperties([
                'student_name' => $student->first_name.' '.$student->last_name,
            ])
            ->log('تم أرشفة الطالب');
    }
}
