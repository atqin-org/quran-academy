<?php

namespace App\Http\Resources\V1;

use App\Models\ProgramSession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ProgramSession
 */
class SessionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** @example 157 */
            'id' => $this->id,
            /**
             * @format date
             *
             * @example 2026-08-16
             */
            'session_date' => $this->session_date?->format('Y-m-d'),
            /**
             * Local wall-clock time `H:i` in the server timezone. Null when the session has no fixed time; treat it as all-day.
             *
             * @example 13:30
             */
            'start_time' => $this->start_time?->format('H:i'),
            /** @example 16:30 */
            'end_time' => $this->end_time?->format('H:i'),
            /**
             * `completed` once any attendance has been recorded.
             *
             * @var 'scheduled'|'completed'|'canceled'
             *
             * @example scheduled
             */
            'status' => $this->status,
            /** Optional sessions do not use up student credits. */
            'is_optional' => (bool) $this->is_optional,
            'program' => new ProgramResource($this->whenLoaded('program')),
            /**
             * Students with a recorded status. Only in the list.
             *
             * @example 5
             */
            'attendance_count' => $this->whenCounted('attendances'),
            /**
             * Students the program currently expects (its club + category + group). For past sessions this is
             * today's roster size, not the size on the day. Only in the list.
             *
             * @example 7
             */
            'expected_count' => $this->whenHas('expected_count'),
        ];
    }
}
