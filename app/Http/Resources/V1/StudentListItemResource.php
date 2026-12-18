<?php

namespace App\Http\Resources\V1;

use App\Models\Student;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Expects `club`, `category`, `group` loaded, the Student::progressAggregates()
 * counts and a `latest_memorization_rating` attribute.
 *
 * @mixin Student
 */
class StudentListItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $memorization = $this->calculateDualDirectionProgress();
        $testedHizbs = (int) ($this->tested_hizbs_count ?? 0);
        $attended = (int) ($this->attended_count ?? 0);
        $counted = (int) ($this->counted_attendances_count ?? 0);

        return [
            /** @example 1 */
            'id' => $this->id,
            /** @example نذير */
            'first_name' => $this->first_name,
            /** @example مصطفاوي */
            'last_name' => $this->last_name,
            'club' => $this->club ? [
                /** @example 1 */
                'id' => $this->club->id,
                /** @example نادي القرآن الكريم – الرياض */
                'name' => $this->club->name,
            ] : null,
            'category' => $this->category ? [
                /** @example 2 */
                'id' => $this->category->id,
                /** @example الأشبال */
                'name' => $this->category->name,
            ] : null,
            'group' => $this->group ? [
                /** @example 4 */
                'id' => $this->group->id,
                /** @example أ */
                'name' => $this->group->name,
            ] : null,
            /** Archived student (only reachable through the detail endpoint). */
            'is_deleted' => $this->trashed(),
            /** The memorized envelope. */
            'memorization' => [
                /**
                 * Memorized ahzab, 0–60.
                 *
                 * @example 15
                 */
                'total_hizbs' => $memorization['total'],
                /**
                 * `total_hizbs` out of 60, one decimal.
                 *
                 * @example 25
                 */
                'percentage' => $memorization['percentage'],
                /**
                 * @var 'ascending'|'descending'
                 *
                 * @example descending
                 */
                'direction' => $this->memorization_direction ?? 'descending',
                /** @example null */
                'last_hizb_ascending' => $this->last_hizb_ascending,
                /** @example 46 */
                'last_hizb_descending' => $this->last_hizb_descending,
            ],
            'repetition' => [
                /**
                 * Distinct ahzab ever tested in repetition.
                 *
                 * @example 8
                 */
                'tested_hizbs' => $testedHizbs,
                /**
                 * `tested_hizbs` out of 60, one decimal.
                 *
                 * @example 13.3
                 */
                'percentage' => round($testedHizbs / 60 * 100, 1),
            ],
            /** All-time attendance. */
            'attendance' => [
                /**
                 * Records with `present` or `late_excused`.
                 *
                 * @example 18
                 */
                'attended' => $attended,
                /**
                 * Every recorded status except `excused`.
                 *
                 * @example 20
                 */
                'total' => $counted,
                /**
                 * `attended` / `total`, one decimal. Null when nothing counts yet.
                 *
                 * @example 90
                 */
                'percentage' => $counted > 0 ? round($attended / $counted * 100, 1) : null,
            ],
            /**
             * The student's latest memorization rating, or null if never rated.
             *
             * @var 'great'|'good'|'mid'|'bad'|'not_memorized'|null
             *
             * @example good
             */
            'rating' => $this->latest_memorization_rating,
            'credits' => [
                /** Unlimited subscription: no credits are used. */
                'unlimited' => $this->hasInfiniteSessions(),
                /**
                 * Remaining session credits; negative when payment is overdue. Null when unlimited.
                 *
                 * @example 7
                 */
                'remaining' => $this->hasInfiniteSessions() ? null : (int) $this->sessions_credit,
            ],
            /**
             * When the latest payment was recorded. Only in `GET /payments/balances`.
             *
             * @example 2026-11-02
             */
            'last_payment_at' => $this->whenHas('last_payment_at', fn ($value) => $value ? Carbon::parse($value)->format('Y-m-d') : null),
        ];
    }
}
