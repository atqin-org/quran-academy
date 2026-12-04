<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class UpdateMemorizationRequest extends FormRequest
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
             * Memorized hizb id, from `GET /quran/ahzab`.
             *
             * @example 12
             */
            'hizb_id' => ['required', 'integer', 'exists:ahzab,id'],
            /**
             * Thumn the student reached. Must belong to `hizb_id`.
             *
             * @example 93
             */
            'thoman_id' => ['nullable', 'integer', 'exists:athman,id'],
            /**
             * `great` جيد جدا, `good` جيد, `mid` متوسط, `bad` ضعيف, `not_memorized` لم يحفظ.
             *
             * @example great
             */
            'rating' => ['nullable', 'in:great,good,mid,bad,not_memorized'],
            /**
             * Supervisor's remark, up to 1000 characters.
             *
             * @example يحتاج إلى مراجعة الثمن الأخير
             */
            'remark' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'hizb_id.required' => 'الحزب مطلوب',
            'hizb_id.exists' => 'الحزب المختار غير موجود',
            'thoman_id.exists' => 'الثمن المختار غير موجود',
            'rating.in' => 'تقييم الحفظ غير صالح',
            'remark.max' => 'ملاحظات الحفظ طويلة جدًا',
        ];
    }
}
