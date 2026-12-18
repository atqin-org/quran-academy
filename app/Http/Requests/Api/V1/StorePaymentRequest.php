<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StorePaymentRequest extends FormRequest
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
            /** `sub` for the monthly subscription, `ins` for the yearly insurance. */
            'type' => ['required', 'in:sub,ins'],
            /**
             * Amount in DZD. Required for a subscription; the insurance is a fixed amount.
             *
             * @example 2000
             */
            'value' => ['exclude_if:type,ins', 'required', 'numeric', 'gt:0'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'type.required' => 'نوع الدفع مطلوب',
            'type.in' => 'نوع الدفع غير صالح',
            'value.required' => 'المبلغ مطلوب',
            'value.numeric' => 'المبلغ يجب أن يكون رقمًا',
            'value.gt' => 'المبلغ يجب أن يكون أكبر من 0',
        ];
    }
}
