<?php

namespace App\Actions\DataReset;

use App\Models\Attendance;
use App\Models\ClubCategorySession;
use App\Models\Payment;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\RepetitionThumn;
use App\Models\Student;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class ResetStudentDataAction
{
    public const CREDITS_ZERO = 'zero';

    public const CREDITS_VALUE = 'value';

    public const CREDITS_RECALCULATE = 'recalculate';

    /**
     * What would change, without changing it.
     *
     * The real run is executed inside a transaction and rolled back, so the numbers are exactly those of
     * {@see execute()}.
     *
     * @param  array{all?: bool, club_id?: int|null, category_id?: int|null, group_id?: int|null, student_ids?: array<int, int>}  $scope
     * @param  array{attendance?: bool, refund_credits?: bool, memorization_records?: bool, memorization_position?: bool, repetitions?: bool, credits?: string|null, credits_value?: int|null, from?: string|null, to?: string|null}  $options
     * @return array{students: int, attendance: int, credits_refunded: int, memorization_records: int, memorization_position: int, repetitions: int, credits: array<int, array{id: int, name: string, before: int, after: int}>}
     */
    public function preview(array $scope, array $options): array
    {
        DB::beginTransaction();

        try {
            return $this->run($scope, $options);
        } finally {
            DB::rollBack();
        }
    }

    /**
     * Clear or correct the chosen data of the chosen students, in one transaction, and log it.
     *
     * Students, staff and payments are never touched. With `attendance`, the memorization and the repetitions
     * recorded in the same sessions go too, and each record's session credit is given back unless
     * `refund_credits` is false. `from` and `to` limit attendance, recorded memorization and repetitions to
     * sessions between the two dates.
     *
     * @param  array{all?: bool, club_id?: int|null, category_id?: int|null, group_id?: int|null, student_ids?: array<int, int>}  $scope
     * @param  array{attendance?: bool, refund_credits?: bool, memorization_records?: bool, memorization_position?: bool, repetitions?: bool, credits?: string|null, credits_value?: int|null, from?: string|null, to?: string|null}  $options
     * @return array{students: int, attendance: int, credits_refunded: int, memorization_records: int, memorization_position: int, repetitions: int, credits: array<int, array{id: int, name: string, before: int, after: int}>}
     */
    public function execute(array $scope, array $options, User $actor): array
    {
        return DB::transaction(function () use ($scope, $options, $actor): array {
            $report = $this->run($scope, $options);

            activity('data_reset')
                ->causedBy($actor)
                ->event('reset')
                ->withProperties([
                    'scope' => $scope,
                    'options' => $options,
                    'result' => ['credits' => count($report['credits'])] + $report,
                ])
                ->log('تم تصحيح بيانات '.$report['students'].' طالب');

            return $report;
        });
    }

    /**
     * The students a scope names, archived ones included: their records are in the same sessions.
     *
     * @param  array{all?: bool, club_id?: int|null, category_id?: int|null, group_id?: int|null, student_ids?: array<int, int>}  $scope
     * @return Builder<Student>
     */
    public static function students(array $scope): Builder
    {
        $query = Student::withTrashed();
        $ids = array_values(array_filter($scope['student_ids'] ?? []));

        if ($ids !== []) {
            return $query->whereIn('students.id', $ids);
        }

        $filtered = false;
        foreach (['club_id', 'category_id', 'group_id'] as $column) {
            if (! empty($scope[$column])) {
                $query->where("students.{$column}", $scope[$column]);
                $filtered = true;
            }
        }

        // Nothing chosen means nobody, unless every club was asked for in so many words.
        return $filtered || ! empty($scope['all']) ? $query : $query->whereRaw('1 = 0');
    }

    /**
     * @param  array<string, mixed>  $scope
     * @param  array<string, mixed>  $options
     * @return array{students: int, attendance: int, credits_refunded: int, memorization_records: int, memorization_position: int, repetitions: int, credits: array<int, array{id: int, name: string, before: int, after: int}>}
     */
    private function run(array $scope, array $options): array
    {
        $studentIds = self::students($scope)->select('students.id');
        $report = [
            'students' => self::students($scope)->count(),
            'attendance' => 0,
            'credits_refunded' => 0,
            'memorization_records' => 0,
            'memorization_position' => 0,
            'repetitions' => 0,
            'credits' => [],
        ];

        $attendances = fn (): Builder => $this->inRange(Attendance::query()->whereIn('student_id', $studentIds), $options);
        $repetitions = fn (): Builder => $this->inRange(Repetition::query()->whereIn('student_id', $studentIds), $options);

        if (! empty($options['attendance'])) {
            if ($options['refund_credits'] ?? true) {
                $report['credits_refunded'] = $this->giveBackCredits($attendances());
            }
            // What was recited in a session goes with the attendance it was recorded on.
            $report['repetitions'] += $this->deleteRepetitions($repetitions());
            $report['attendance'] = $attendances()->delete();
        }

        if (! empty($options['memorization_records'])) {
            $report['memorization_records'] = $attendances()
                ->where(fn (Builder $query) => $query
                    ->whereNotNull('hizb_id')
                    ->orWhereNotNull('thoman_id')
                    ->orWhereNotNull('memorization_rating')
                    ->orWhereNotNull('memorization_remark'))
                ->update(['hizb_id' => null, 'thoman_id' => null, 'memorization_rating' => null, 'memorization_remark' => null]);
        }

        if (! empty($options['memorization_position'])) {
            $report['memorization_position'] = self::students($scope)
                ->where(fn (Builder $query) => $query
                    ->whereNotNull('last_hizb_ascending')
                    ->orWhereNotNull('last_hizb_descending')
                    ->orWhere('ahzab_up', '!=', 0)
                    ->orWhere('ahzab_down', '!=', 0)
                    ->orWhere('ahzab', '!=', 0))
                ->update(['last_hizb_ascending' => null, 'last_hizb_descending' => null, 'ahzab_up' => 0, 'ahzab_down' => 0, 'ahzab' => 0]);
        }

        if (! empty($options['repetitions'])) {
            $report['repetitions'] += $this->deleteRepetitions($repetitions());
        }

        if (! empty($options['credits'])) {
            $report['credits'] = $this->setCredits($scope, (string) $options['credits'], (int) ($options['credits_value'] ?? 0));
        }

        return $report;
    }

    /**
     * Keep only the records of sessions between the two dates, when dates are given.
     *
     * @param  Builder<Attendance>|Builder<Repetition>  $query
     * @param  array<string, mixed>  $options
     * @return Builder<Attendance>|Builder<Repetition>
     */
    private function inRange(Builder $query, array $options): Builder
    {
        $from = $options['from'] ?? null;
        $to = $options['to'] ?? null;

        if (! $from && ! $to) {
            return $query;
        }

        return $query->whereIn('session_id', ProgramSession::query()
            ->select('id')
            ->when($from, fn (Builder $sessions) => $sessions->whereDate('session_date', '>=', $from))
            ->when($to, fn (Builder $sessions) => $sessions->whereDate('session_date', '<=', $to)));
    }

    /**
     * Return to each student the session credit that every one of these records had used.
     *
     * @param  Builder<Attendance>  $attendances
     */
    private function giveBackCredits(Builder $attendances): int
    {
        $used = $attendances
            ->whereIn('status', Attendance::CREDIT_USING_STATUSES)
            ->whereIn('session_id', ProgramSession::query()->select('id')->where('is_optional', false))
            ->selectRaw('student_id, COUNT(*) as used')
            ->groupBy('student_id')
            ->pluck('used', 'student_id');

        $given = 0;
        foreach ($used as $studentId => $count) {
            // A subscription of 0 means unlimited sessions: those students have no balance to restore.
            $given += (int) $count * Student::withTrashed()
                ->whereKey($studentId)
                ->where('subscription', '!=', 0)
                ->increment('sessions_credit', (int) $count);
        }

        return $given;
    }

    /**
     * @param  Builder<Repetition>  $repetitions
     */
    private function deleteRepetitions(Builder $repetitions): int
    {
        RepetitionThumn::query()->whereIn('repetition_id', (clone $repetitions)->select('repetitions.id'))->delete();

        return $repetitions->delete();
    }

    /**
     * Set the session balance of every student with a limited subscription.
     *
     * @param  array<string, mixed>  $scope
     * @return array<int, array{id: int, name: string, before: int, after: int}> Only the students whose balance changes
     */
    private function setCredits(array $scope, string $mode, int $value): array
    {
        $changes = [];
        $sessionsPerMonth = [];

        $students = self::students($scope)
            ->where('subscription', '!=', 0)
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'last_name', 'club_id', 'category_id', 'sessions_credit']);

        foreach ($students as $student) {
            $before = (int) $student->sessions_credit;
            $after = match ($mode) {
                self::CREDITS_ZERO => 0,
                self::CREDITS_VALUE => $value,
                default => $this->recalculated(
                    $student,
                    $sessionsPerMonth["{$student->club_id}:{$student->category_id}"]
                        ??= ClubCategorySession::getSessionsPerMonth((int) $student->club_id, (int) $student->category_id),
                ),
            };

            if ($after === $before) {
                continue;
            }

            Student::withTrashed()->whereKey($student->id)->update(['sessions_credit' => $after]);
            $changes[] = ['id' => $student->id, 'name' => trim($student->first_name.' '.$student->last_name), 'before' => $before, 'after' => $after];
        }

        return $changes;
    }

    /**
     * Months paid × the class's sessions per month, minus the sessions already used.
     */
    private function recalculated(Student $student, int $sessionsPerMonth): int
    {
        $months = Payment::query()
            ->where('student_id', $student->id)
            ->where('type', 'sub')
            ->get(['start_at', 'end_at'])
            ->sum(fn (Payment $payment): int => $payment->start_at && $payment->end_at
                ? max(0, (int) round(Carbon::parse($payment->start_at)->diffInMonths(Carbon::parse($payment->end_at))))
                : 0);

        $used = Attendance::query()
            ->where('student_id', $student->id)
            ->whereIn('status', Attendance::CREDIT_USING_STATUSES)
            ->whereIn('session_id', ProgramSession::query()->select('id')->where('is_optional', false))
            ->count();

        return $months * $sessionsPerMonth - $used;
    }
}
