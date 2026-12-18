<?php

namespace App\Actions\Student;

use App\Helpers\ArabicNormalizer;
use App\Models\Guardian;
use App\Models\Student;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CreateStudentAction
{
    /**
     * Register a student, with a guardian record for each parent that has any detail.
     * The caller validates the data and checks access to the club and category.
     *
     * @param  array<string, mixed>  $data  Keys as in the web form (`firstName`, `club`, `father.phone`, …).
     *
     * @throws ValidationException When a student (archived included) already has this name and birthdate.
     */
    public function execute(array $data): Student
    {
        $birthdate = $data['birthdate']->format('Y-m-d');

        $this->guardDuplicate($data['firstName'], $data['lastName'], $birthdate);

        return DB::transaction(function () use ($data, $birthdate): Student {
            $data['father_id'] = $this->createGuardian($data['father'] ?? null, 'male');
            $data['mother_id'] = $this->createGuardian($data['mother'] ?? null, 'female');

            Student::create($data);

            // Student::create() returns nothing; the duplicate check makes name + birthdate unique.
            return Student::query()
                ->where('first_name', $data['firstName'])
                ->where('last_name', $data['lastName'])
                ->whereDate('birthdate', $birthdate)
                ->latest('id')
                ->firstOrFail();
        });
    }

    /**
     * @param  array{name?: string|null, phone?: string|null, job?: string|null}|null  $data
     */
    public static function isGuardianEmpty(?array $data): bool
    {
        return collect(['name', 'phone', 'job'])
            ->every(function (string $field) use ($data): bool {
                $value = $data[$field] ?? null;

                return is_string($value) ? trim($value) === '' : $value === null;
            });
    }

    /**
     * Compare by normalized name + birthdate.
     *
     * @throws ValidationException
     */
    private function guardDuplicate(string $firstName, string $lastName, string $birthdate): void
    {
        $normalizedFirst = ArabicNormalizer::normalize($firstName);
        $normalizedLast = ArabicNormalizer::normalize($lastName);

        $duplicates = Student::withTrashed()
            ->whereDate('birthdate', $birthdate)
            ->get(['id', 'first_name', 'last_name', 'deleted_at'])
            ->filter(fn (Student $student): bool => ArabicNormalizer::normalize($student->first_name) === $normalizedFirst
                && ArabicNormalizer::normalize($student->last_name) === $normalizedLast);

        if ($duplicates->isEmpty()) {
            return;
        }

        throw ValidationException::withMessages([
            'firstName' => $duplicates->contains(fn (Student $student): bool => $student->trashed())
                ? 'يوجد طالب مؤرشف بنفس الاسم وتاريخ الميلاد. يمكنك استعادته من الأرشيف.'
                : 'يوجد طالب مسجل بالفعل بنفس الاسم وتاريخ الميلاد.',
        ]);
    }

    /**
     * @param  array{name?: string|null, phone?: string|null, job?: string|null}|null  $data
     */
    private function createGuardian(?array $data, string $gender): ?int
    {
        if (self::isGuardianEmpty($data)) {
            return null;
        }

        return Guardian::create([
            'phone' => $data['phone'] ?? null,
            'name' => $data['name'] ?? null,
            'job' => $data['job'] ?? null,
            'gender' => $gender,
        ])->id;
    }
}
