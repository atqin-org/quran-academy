<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StorePushTokenRequest extends FormRequest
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
             * The Expo push token from `getExpoPushTokenAsync()`: `ExponentPushToken[…]` or `ExpoPushToken[…]`.
             *
             * @example ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]
             */
            'token' => ['required', 'string', 'max:255', 'regex:/^Expo(nent)?PushToken\[[^\]]+\]$/'],
            /** @example android */
            'platform' => ['nullable', 'in:ios,android'],
            /** @example Pixel 8 */
            'device_name' => ['nullable', 'string', 'max:255'],
            /**
             * The app's own name for this account. It comes back as `data.account` in every push to this device,
             * so an app signed in to several servers knows which account a push is for.
             *
             * @example https://club.example.org#12
             */
            'client_ref' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'token.required' => 'رمز الإشعارات مطلوب',
            'token.regex' => 'رمز الإشعارات غير صالح',
            'platform.in' => 'نظام التشغيل غير صالح',
            'device_name.max' => 'اسم الجهاز طويل جدًا',
            'client_ref.max' => 'مرجع الحساب طويل جدًا',
        ];
    }
}
