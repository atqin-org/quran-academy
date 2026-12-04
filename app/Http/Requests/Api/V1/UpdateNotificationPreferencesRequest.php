<?php

namespace App\Http\Requests\Api\V1;

use App\Notifications\Registry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateNotificationPreferencesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Partial update: only the flags sent for a type are changed.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            /**
             * One entry per type to change.
             *
             * @example [{"type":"session_starting_soon","push":false},{"type":"session_attendance_reminder","push":true}]
             */
            'preferences' => ['required', 'array', 'min:1'],
            /**
             * A `type` from `GET /me/notification-preferences`. Each type at most once.
             *
             * @example session_starting_soon
             */
            'preferences.*.type' => ['required', 'string', 'distinct', Rule::in(Registry::types())],
            /** Show in the in-app list. Omit to keep the current value. */
            'preferences.*.in_app' => ['sometimes', 'boolean'],
            /** Send emails, for types with `allow_email`. Omit to keep the current value. */
            'preferences.*.email' => ['sometimes', 'boolean'],
            /**
             * Push to the user's devices. Omit to keep the current value.
             *
             * @example false
             */
            'preferences.*.push' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'preferences.required' => 'قائمة الإعدادات مطلوبة',
            'preferences.*.type.required' => 'نوع التنبيه مطلوب',
            'preferences.*.type.in' => 'نوع التنبيه غير معروف',
            'preferences.*.type.distinct' => 'نوع التنبيه مكرر',
            'preferences.*.in_app.boolean' => 'قيمة غير صالحة',
            'preferences.*.email.boolean' => 'قيمة غير صالحة',
            'preferences.*.push.boolean' => 'قيمة غير صالحة',
        ];
    }
}
