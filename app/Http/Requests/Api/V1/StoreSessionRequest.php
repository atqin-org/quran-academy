<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            /**
             * @format date
             *
             * @example 2026-09-12
             */
            'session_date' => ['required', 'date_format:Y-m-d'],
            /**
             * Local time `H:i`, or null for a session without a fixed time.
             *
             * @example 08:00
             */
            'start_time' => ['nullable', 'date_format:H:i'],
            /** @example 10:00 */
            'end_time' => ['nullable', 'date_format:H:i'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'session_date.required' => 'تاريخ الحصة مطلوب',
            'session_date.date_format' => 'تاريخ الحصة غير صالح',
            'start_time.date_format' => 'وقت البداية غير صالح',
            'end_time.date_format' => 'وقت النهاية غير صالح',
        ];
    }
}
