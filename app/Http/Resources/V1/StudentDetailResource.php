<?php

namespace App\Http\Resources\V1;

use App\Models\Student;
use Illuminate\Http\Request;

/**
 * The list item plus credits and recent activity.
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
        return array_merge(parent::toArray($request), [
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
}
