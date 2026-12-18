<?php

namespace App\Http\Resources\V1;

use App\Models\Payment;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Payment
 */
class PaymentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** @example 412 */
            'id' => $this->id,
            /**
             * @var 'sub'|'ins'
             *
             * @example sub
             */
            'type' => $this->type,
            /** @example 2000 */
            'value' => (float) $this->value,
            /**
             * First day covered.
             *
             * @example 2026-11-02
             */
            'start_at' => $this->start_at ? Carbon::parse($this->start_at)->format('Y-m-d') : null,
            /** @example 2027-01-02 */
            'end_at' => $this->end_at ? Carbon::parse($this->end_at)->format('Y-m-d') : null,
            /** @example 2026-11-02T17:05:00 */
            'created_at' => $this->created_at?->format('Y-m-d\TH:i:s'),
            /**
             * Who recorded it.
             *
             * @example نسيمة قادري
             */
            'recorded_by' => $this->user ? trim($this->user->name.' '.$this->user->last_name) : null,
        ];
    }
}
