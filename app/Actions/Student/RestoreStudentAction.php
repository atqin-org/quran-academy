<?php

namespace App\Actions\Student;

use App\Models\Student;
use App\Models\User;

class RestoreStudentAction
{
    /**
     * Bring an archived student back.
     */
    public function execute(Student $student, User $actor): void
    {
        $student->restore();

        activity('student')
            ->performedOn($student)
            ->causedBy($actor)
            ->event('restored')
            ->withProperties([
                'student_name' => $student->first_name.' '.$student->last_name,
            ])
            ->log('تم استعادة الطالب من الأرشيف');
    }
}
