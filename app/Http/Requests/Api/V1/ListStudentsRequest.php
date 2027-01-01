<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class ListStudentsRequest extends FormRequest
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
             * Part of the name; matches "first last" or "last first".
             *
             * @example يوسف بن
             */
            'search' => ['nullable', 'string', 'max:100'],
            /**
             * Only this club. A club outside the user's scope returns no students.
             *
             * @example 1
             */
            'club_id' => ['nullable', 'integer'],
            /**
             * Only this category.
             *
             * @example 2
             */
            'category_id' => ['nullable', 'integer'],
            /**
             * Only this group (فوج).
             *
             * @example 4
             */
            'group_id' => ['nullable', 'integer'],
            /**
             * List the archived students instead of the active ones.
             *
             * @default false
             */
            'archived' => ['nullable', 'boolean'],
            /**
             * `name` (first then last name), `memorization` (memorized ahzab), `repetition` (distinct ahzab tested)
             * or `attendance` (attendance rate).
             *
             * @default name
             */
            'sort' => ['nullable', 'in:name,memorization,repetition,attendance'],
            /**
             * Defaults to `asc` for `name` and `desc` for the percentages.
             *
             * @example desc
             */
            'direction' => ['nullable', 'in:asc,desc'],
            /**
             * Students per page, 1–100.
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
            'search.max' => 'نص البحث طويل جدًا',
            'sort.in' => 'قيمة الترتيب غير صالحة',
            'direction.in' => 'اتجاه الترتيب غير صالح',
            'per_page.max' => 'لا يمكن طلب أكثر من 100 طالب في الصفحة',
        ];
    }
}
