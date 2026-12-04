<?php

namespace App\Http\Resources\V1;

use App\Models\Hizb;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Hizb
 */
class HizbResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /**
             * Send this as `hizb_id`.
             *
             * @example 1
             */
            'id' => $this->id,
            /**
             * Position in the Quran, 1–60.
             *
             * @example 1
             */
            'number' => $this->number,
            /**
             * Opening words of the hizb.
             *
             * @example الحمد لله رب العالمين
             */
            'start' => $this->start,
            /** The 8 athman of this hizb, in order. */
            'athman' => $this->athman->sortBy('number')->map(fn ($thoman): array => [
                /**
                 * Send this as `thoman_id`.
                 *
                 * @example 1
                 */
                'id' => $thoman->id,
                /**
                 * Position inside the hizb, 1–8.
                 *
                 * @example 1
                 */
                'number' => $thoman->number,
                /**
                 * Opening words of the thumn.
                 *
                 * @example الحمد لله رب العالمين
                 */
                'start' => $thoman->start,
            ])->values(),
        ];
    }
}
