<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreProgramRequest extends FormRequest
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
            /** @example برنامج الشتاء */
            'name' => ['required', 'string', 'max:255'],
            /**
             * An id from `GET /subjects`.
             *
             * @example 1
             */
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            /**
             * A club from `GET /student-options`.
             *
             * @example 1
             */
            'club_id' => ['required', 'integer', 'exists:clubs,id'],
            /**
             * A category the user may access in that club.
             *
             * @example 2
             */
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            /**
             * A group from `GET /groups`, or null for every student of the category.
             *
             * @example 4
             */
            'group_id' => ['nullable', 'integer', 'exists:groups,id'],
            /**
             * @format date
             *
             * @example 2026-09-01
             */
            'start_date' => ['required', 'date_format:Y-m-d'],
            /**
             * @format date
             *
             * @example 2026-12-31
             */
            'end_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            /**
             * Days the program meets, as three-letter English day names.
             *
             * @example ["Sat","Tue"]
             */
            'days_of_week' => ['required', 'array', 'min:1'],
            'days_of_week.*' => ['required', 'distinct', 'in:Sat,Sun,Mon,Tue,Wed,Thu,Fri'],
            /**
             * The sessions to keep, one per date. When omitted or empty, a session is generated for every chosen
             * day between the start and end dates. On update, a session that is completed or has attendance is
             * never removed, listed or not.
             */
            'sessions' => ['nullable', 'array'],
            /**
             * @format date
             *
             * @example 2026-09-05
             */
            'sessions.*.date' => ['required', 'date_format:Y-m-d', 'distinct'],
            /** @example 08:00 */
            'sessions.*.start_time' => ['nullable', 'date_format:H:i'],
            /** @example 10:00 */
            'sessions.*.end_time' => ['nullable', 'date_format:H:i'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'اسم البرنامج مطلوب',
            'name.max' => 'اسم البرنامج طويل جدًا',
            'subject_id.required' => 'المادة مطلوبة',
            'subject_id.exists' => 'المادة غير موجودة',
            'club_id.required' => 'النادي مطلوب',
            'club_id.exists' => 'النادي غير موجود',
            'category_id.required' => 'الفئة مطلوبة',
            'category_id.exists' => 'الفئة غير موجودة',
            'group_id.exists' => 'الفوج غير موجود',
            'start_date.required' => 'تاريخ البداية مطلوب',
            'start_date.date_format' => 'تاريخ البداية غير صالح',
            'end_date.required' => 'تاريخ النهاية مطلوب',
            'end_date.date_format' => 'تاريخ النهاية غير صالح',
            'end_date.after_or_equal' => 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية',
            'days_of_week.required' => 'اختر يومًا واحدًا على الأقل',
            'days_of_week.min' => 'اختر يومًا واحدًا على الأقل',
            'days_of_week.*.in' => 'يوم غير صالح',
            'days_of_week.*.distinct' => 'اليوم مكرر',
            'sessions.*.date.required' => 'تاريخ الحصة مطلوب',
            'sessions.*.date.date_format' => 'تاريخ الحصة غير صالح',
            'sessions.*.date.distinct' => 'توجد حصتان في التاريخ نفسه',
            'sessions.*.start_time.date_format' => 'وقت البداية غير صالح',
            'sessions.*.end_time.date_format' => 'وقت النهاية غير صالح',
        ];
    }

    /**
     * The program's own columns, as the actions expect them.
     *
     * @return array<string, mixed>
     */
    public function programData(): array
    {
        return [
            'name' => $this->validated('name'),
            'subject_id' => $this->integer('subject_id'),
            'club_id' => $this->integer('club_id'),
            'category_id' => $this->integer('category_id'),
            'group_id' => $this->validated('group_id'),
            'start_date' => $this->validated('start_date'),
            'end_date' => $this->validated('end_date'),
            'days_of_week' => array_values($this->validated('days_of_week')),
        ];
    }

    /**
     * @return array<int, array{date: string, start_time?: ?string, end_time?: ?string}>
     */
    public function sessions(): array
    {
        return array_values($this->validated('sessions') ?? []);
    }
}
