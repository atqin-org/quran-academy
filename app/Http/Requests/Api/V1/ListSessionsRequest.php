<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class ListSessionsRequest extends FormRequest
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
             * Earliest session date, inclusive.
             *
             * @example 2026-08-01
             */
            'from' => ['nullable', 'date_format:Y-m-d'],
            /**
             * Latest session date, inclusive.
             *
             * @example 2026-08-31
             */
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            /**
             * Only this program's sessions. An id from `GET /programs`.
             *
             * @example 3
             */
            'program_id' => ['nullable', 'integer', 'exists:programs,id'],
            /**
             * Sort by date, then start time.
             *
             * @default asc
             */
            'order' => ['nullable', 'in:asc,desc'],
            /**
             * Also return canceled sessions.
             *
             * @default false
             */
            'include_canceled' => ['nullable', 'boolean'],
            /**
             * Sessions per page, 1–100.
             *
             * @default 20
             *
             * @example 50
             */
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            /**
             * Page number.
             *
             * @default 1
             */
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'from.date_format' => 'صيغة تاريخ البداية غير صالحة (Y-m-d)',
            'to.date_format' => 'صيغة تاريخ النهاية غير صالحة (Y-m-d)',
            'to.after_or_equal' => 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية',
            'program_id.exists' => 'البرنامج غير موجود',
            'order.in' => 'قيمة الترتيب غير صالحة',
            'per_page.max' => 'لا يمكن طلب أكثر من 100 حصة في الصفحة',
        ];
    }
}
