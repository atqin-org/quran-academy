<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceStatusRequest extends FormRequest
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
             * `present` حاضر, `late_excused` متأخر بعذر, `absent` غائب, `excused` غائب بعذر (no credit used), `kicked` مطرود.
             *
             * @example late_excused
             */
            'status' => ['required', 'in:present,absent,excused,late_excused,kicked'],
            /**
             * Why the student was late, excused or kicked, up to 255 characters. Cleared when omitted.
             *
             * @example ازدحام في الطريق
             */
            'reason' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'status.required' => 'حالة الحضور مطلوبة',
            'status.in' => 'حالة الحضور غير صالحة',
            'reason.max' => 'السبب طويل جدًا',
        ];
    }
}
