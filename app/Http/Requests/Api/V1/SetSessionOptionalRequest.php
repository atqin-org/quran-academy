<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class SetSessionOptionalRequest extends FormRequest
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
             * True makes the session optional (it uses no credit), false makes it required again.
             *
             * @example true
             */
            'is_optional' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'is_optional.required' => 'حدّد هل الحصة اختيارية',
            'is_optional.boolean' => 'قيمة غير صالحة',
        ];
    }
}
