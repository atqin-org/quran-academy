<?php

namespace App\Http\Resources\V1;

use App\Models\Repetition;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One tested hizb (مقطع) in a session.
 *
 * @mixin Repetition
 */
class RepetitionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** @example 812 */
            'id' => $this->id,
            /** @example 12 */
            'hizb_id' => $this->hizb_id,
            /**
             * 1–60.
             *
             * @example 12
             */
            'hizb_number' => $this->hizb?->number,
            /**
             * Set when a supervisor listened. Exactly one of `tester_user_id` / `tester_student_id` is set.
             *
             * @example 12
             */
            'tester_user_id' => $this->tester_user_id,
            /**
             * Set when a classmate listened.
             *
             * @example null
             */
            'tester_student_id' => $this->tester_student_id,
            /**
             * @var 'great'|'good'|'mid'|'bad'|'not_memorized'|null
             *
             * @example good
             */
            'overall_rating' => $this->overall_rating,
            /** @example أداء جيد مع بعض التردد */
            'remark' => $this->remark,
            /** Tested athman. A thumn absent from this list was skipped. */
            'thumns' => $this->thumns->map(fn ($thumn): array => [
                /** @example 93 */
                'thoman_id' => $thumn->thoman_id,
                /**
                 * 1–8 inside the hizb.
                 *
                 * @example 5
                 */
                'thoman_number' => $thumn->thoman?->number,
                /**
                 * `good` (✓) or `bad` (✗).
                 *
                 * @var 'good'|'bad'
                 *
                 * @example bad
                 */
                'result' => $thumn->result,
                /**
                 * Only for `bad`.
                 *
                 * @example 2
                 */
                'mistakes_count' => $thumn->mistakes_count,
                /**
                 * Only for `bad`.
                 *
                 * @example نسيان آية 12
                 */
                'note' => $thumn->note,
            ])->values(),
        ];
    }
}
