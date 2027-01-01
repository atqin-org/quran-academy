<?php

namespace App\Actions\DataReset;

use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class SetStudentCreditsAction
{
    /**
     * Set the session balance of each listed student to the number typed for them.
     *
     * Students with an unlimited subscription (0) have no balance and are skipped.
     *
     * @param  array<int, array{id: int, credit: int}>  $rows
     * @return array<int, array{id: int, name: string, before: int, after: int}> Only the students whose balance changed
     */
    public function execute(array $rows, User $actor): array
    {
        return DB::transaction(function () use ($rows, $actor): array {
            $wanted = collect($rows)->mapWithKeys(fn (array $row): array => [(int) $row['id'] => (int) $row['credit']]);
            $changes = [];

            $students = Student::withTrashed()
                ->whereIn('id', $wanted->keys())
                ->where('subscription', '!=', 0)
                ->get(['id', 'first_name', 'last_name', 'sessions_credit']);

            foreach ($students as $student) {
                $before = (int) $student->sessions_credit;
                $after = $wanted[$student->id];

                if ($after === $before) {
                    continue;
                }

                Student::withTrashed()->whereKey($student->id)->update(['sessions_credit' => $after]);
                $changes[] = ['id' => $student->id, 'name' => trim($student->first_name.' '.$student->last_name), 'before' => $before, 'after' => $after];
            }

            if ($changes !== []) {
                activity('data_reset')
                    ->causedBy($actor)
                    ->event('credits_set')
                    ->withProperties(['changes' => $changes])
                    ->log('تم تعديل رصيد الحصص لـ '.count($changes).' طالب');
            }

            return $changes;
        });
    }
}
