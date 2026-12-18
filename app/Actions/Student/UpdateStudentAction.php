<?php

namespace App\Actions\Student;

use App\Models\Guardian;
use App\Models\Student;
use Illuminate\Support\Facades\DB;

class UpdateStudentAction
{
    /**
     * Update a student and their parents. The caller validates the data and checks access.
     *
     * `picture` and `file` follow the web form: an upload replaces the stored document, the stored
     * path keeps it, and a missing key deletes it.
     *
     * @param  array<string, mixed>  $data  Keys as in the web form (`firstName`, `club`, `father.phone`, …).
     */
    public function execute(Student $student, array $data): Student
    {
        return DB::transaction(function () use ($student, $data): Student {
            $student->father_id = $this->saveGuardian($student->father_id, $data['father'] ?? null, 'male');
            $student->mother_id = $this->saveGuardian($student->mother_id, $data['mother'] ?? null, 'female');

            $student->update($data);
            $student->save();

            return $student;
        });
    }

    /**
     * Update the linked guardian, or create one. Empty details leave an existing guardian as it is.
     *
     * @param  array{name?: string|null, phone?: string|null, job?: string|null}|null  $data
     */
    private function saveGuardian(?int $guardianId, ?array $data, string $gender): ?int
    {
        if (CreateStudentAction::isGuardianEmpty($data)) {
            return $guardianId;
        }

        $details = [
            'phone' => $data['phone'] ?? null,
            'name' => $data['name'] ?? null,
            'job' => $data['job'] ?? null,
        ];

        $guardian = Guardian::find($guardianId);

        if ($guardian) {
            $guardian->update($details);

            return $guardian->id;
        }

        return Guardian::create($details + ['gender' => $gender])->id;
    }
}
