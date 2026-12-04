<?php

namespace App\Http\Resources\V1;

use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A student as seen on one session's attendance sheet.
 *
 * Expects `attendances` and `repetitions` to be loaded already filtered to the
 * session, `group`, and a `tested_hizbs_count` aggregate.
 *
 * @mixin Student
 */
class SessionStudentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $attendance = $this->attendances->first();
        $memorization = $this->calculateDualDirectionProgress();
        $testedHizbs = (int) ($this->tested_hizbs_count ?? 0);

        return [
            /** @example 1 */
            'id' => $this->id,
            /** @example نذير */
            'first_name' => $this->first_name,
            /** @example مصطفاوي */
            'last_name' => $this->last_name,
            /** The student's current group (فوج), or null. */
            'group' => $this->group ? [
                /** @example 4 */
                'id' => $this->group->id,
                /** @example أ */
                'name' => $this->group->name,
            ] : null,
            /** Archived since this status was recorded. Shown for history; avoid new writes. */
            'is_deleted' => $this->trashed(),
            /** This session's record. Null until a status has been recorded. */
            'attendance' => $attendance ? [
                /**
                 * @var 'present'|'absent'|'excused'|'late_excused'|'kicked'
                 *
                 * @example present
                 */
                'status' => $attendance->status,
                /**
                 * Why the student was late, excused or kicked.
                 *
                 * @example null
                 */
                'reason' => $attendance->excusedReason,
                /**
                 * Memorized hizb (حفظ) for this session.
                 *
                 * @example 12
                 */
                'hizb_id' => $attendance->hizb_id,
                /** @example 93 */
                'thoman_id' => $attendance->thoman_id,
                /**
                 * @var 'great'|'good'|'mid'|'bad'|'not_memorized'|null
                 *
                 * @example great
                 */
                'memorization_rating' => $attendance->memorization_rating,
                /** @example null */
                'memorization_remark' => $attendance->memorization_remark,
            ] : null,
            /** The memorized envelope. Repetition hizbs must fall inside it. */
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
                /**
                 * Memorized 1..this. Null when none.
                 *
                 * @example null
                 */
                'last_hizb_ascending' => $this->last_hizb_ascending,
                /**
                 * Memorized this..60. Null when none.
                 *
                 * @example 46
                 */
                'last_hizb_descending' => $this->last_hizb_descending,
            ],
            'credits' => [
                /** Unlimited subscription: no credits are used. */
                'unlimited' => $this->hasInfiniteSessions(),
                /**
                 * Remaining session credits; negative when overdue. Null when unlimited.
                 *
                 * @example 9
                 */
                'remaining' => $this->hasInfiniteSessions() ? null : (int) $this->sessions_credit,
            ],
            'repetition' => [
                /**
                 * Distinct ahzab ever tested in repetition.
                 *
                 * @example 8
                 */
                'tested_hizbs' => $testedHizbs,
                /** @example 13.3 */
                'percentage' => round($testedHizbs / 60 * 100, 1),
            ],
            /** This session's repetition sections for the student. */
            'repetitions' => RepetitionResource::collection($this->repetitions),
        ];
    }
}
