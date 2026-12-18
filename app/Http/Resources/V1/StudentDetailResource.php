<?php

namespace App\Http\Resources\V1;

use App\Models\Guardian;
use App\Models\Student;
use Illuminate\Http\Request;

/**
 * The list item plus the subscription, guardians, form values and recent activity.
 * Expects `father` and `mother` loaded too.
 *
 * @mixin Student
 */
class StudentDetailResource extends StudentListItemResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $lastPayment = $this->payments()->with('user')->latest()->latest('id')->first();

        return array_merge(parent::toArray($request), [
            /**
             * All-time records per status; every status is always present.
             *
             * @var array{present: int, late_excused: int, absent: int, excused: int, kicked: int}
             *
             * @example {"present":17,"late_excused":1,"absent":1,"excused":2,"kicked":0}
             */
            'attendance_by_status' => $this->attendanceByStatus(),
            'subscription' => [
                /**
                 * DZD per month. 0 means exempt.
                 *
                 * @example 1000
                 */
                'monthly_fee' => (float) $this->subscription,
                /** @example 2026-12-31 */
                'paid_until' => $this->subscription_expire_at?->format('Y-m-d'),
                /** @example 2026-10-31 */
                'insured_until' => $this->insurance_expire_at?->format('Y-m-d'),
                'last_payment' => $lastPayment ? new PaymentResource($lastPayment) : null,
            ],
            'guardians' => [
                /** @var array{name: string|null, phone: string|null, job: string|null}|null */
                'father' => $this->guardian($this->father),
                /** @var array{name: string|null, phone: string|null, job: string|null}|null */
                'mother' => $this->guardian($this->mother),
            ],
            /** The values of the edit form that are not above. */
            'profile' => [
                /**
                 * @var 'male'|'female'
                 *
                 * @example male
                 */
                'gender' => $this->gender,
                /** @example 2014-03-14 */
                'birthdate' => $this->birthdate?->format('Y-m-d'),
                /**
                 * @var 'good'|'mid'|'low'
                 *
                 * @example mid
                 */
                'social_status' => $this->social_status,
                /** @example null */
                'chronic_disease' => $this->cronic_disease,
                /** @example null */
                'family_status' => $this->family_status,
            ],
            /**
             * Up to 10 latest entries, newest first. Each is either a memorization (`type: memorization`, with
             * `thoman_number`, `count` null) or a repetition section (`type: repetition`, with `count` = athman tested,
             * `thoman_number` null).
             *
             * @var array<int, array{type: 'memorization'|'repetition', date: string|null, hizb_number: int|null, thoman_number: int|null, rating: 'great'|'good'|'mid'|'bad'|'not_memorized'|null, count: int|null}>
             *
             * @example [{"type":"memorization","date":"2026-08-16","hizb_number":46,"thoman_number":3,"rating":"great","count":null},{"type":"repetition","date":"2026-08-14","hizb_number":50,"thoman_number":null,"rating":"good","count":8}]
             */
            'recent_activities' => $this->recentActivities(),
        ]);
    }

    /**
     * @return array{present: int, late_excused: int, absent: int, excused: int, kicked: int}
     */
    private function attendanceByStatus(): array
    {
        $counts = $this->attendances()->toBase()->groupBy('status')->selectRaw('status, count(*) as total')->pluck('total', 'status');

        return collect(['present', 'late_excused', 'absent', 'excused', 'kicked'])
            ->mapWithKeys(fn (string $status): array => [$status => (int) ($counts[$status] ?? 0)])
            ->all();
    }

    /**
     * @return array{name: string|null, phone: string|null, job: string|null}|null
     */
    private function guardian(?Guardian $guardian): ?array
    {
        return $guardian ? ['name' => $guardian->name, 'phone' => $guardian->phone, 'job' => $guardian->job] : null;
    }
}
