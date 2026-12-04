<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StatisticsSummaryRequest extends FormRequest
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
             * Earliest session date, inclusive. Limits attendance, ratings and the program list.
             *
             * @example 2026-07-01
             */
            'from' => ['nullable', 'date_format:Y-m-d'],
            /**
             * Latest session date, inclusive.
             *
             * @example 2026-09-30
             */
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            /**
             * Narrow everything to one program: its students (club + category + group) and its sessions.
             *
             * @example 3
             */
            'program_id' => ['nullable', 'integer', 'exists:programs,id'],
            /**
             * Only students and programs of this club.
             *
             * @example 1
             */
            'club_id' => ['nullable', 'integer'],
            /**
             * Only students and programs of this category.
             *
             * @example 2
             */
            'category_id' => ['nullable', 'integer'],
            /**
             * Number of students in `ranking`.
             *
             * @default 10
             */
            'ranking_limit' => ['nullable', 'integer', 'min:1', 'max:50'],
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
            'ranking_limit.max' => 'لا يمكن طلب أكثر من 50 طالبًا في الترتيب',
        ];
    }
}
