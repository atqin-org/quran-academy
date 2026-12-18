<?php

namespace App\Http\Requests\Api\V1;

use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;

class StoreStudentRequest extends FormRequest
{
    /**
     * API field => key used by the web form and the shared student actions.
     */
    private const FORM_KEYS = [
        'first_name' => 'firstName',
        'last_name' => 'lastName',
        'social_status' => 'socialStatus',
        'chronic_disease' => 'cronicDisease',
        'family_status' => 'familyStatus',
        'club_id' => 'club',
        'category_id' => 'category',
        'memorization_direction' => 'memorizationDirection',
    ];

    public function authorize(): bool
    {
        return true;
    }

    /**
     * The same rules as the web form.
     *
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            /** @example إلياس */
            'first_name' => ['required', 'string'],
            /** @example بوزيان */
            'last_name' => ['required', 'string'],
            'gender' => ['required', 'in:male,female'],
            /**
             * Between 3 and 100 years ago.
             *
             * @example 2016-03-14
             */
            'birthdate' => [
                'required',
                'date_format:Y-m-d',
                'before:'.now()->subYears(3)->format('Y-m-d'),
                'after:'.now()->subYears(100)->format('Y-m-d'),
            ],
            'social_status' => ['required', 'in:good,mid,low'],
            /** Null when the student has none. */
            'chronic_disease' => ['nullable', 'string'],
            'family_status' => ['nullable', 'string'],
            'father' => ['nullable', 'array'],
            'father.name' => ['nullable', 'string'],
            'father.job' => ['nullable', 'string'],
            /**
             * At least one parent's phone is required.
             *
             * @example 0550123456
             */
            'father.phone' => ['required_without:mother.phone', 'nullable', 'regex:/^0[567]\d{8}$/'],
            'mother' => ['nullable', 'array'],
            'mother.name' => ['nullable', 'string'],
            'mother.job' => ['nullable', 'string'],
            'mother.phone' => ['required_without:father.phone', 'nullable', 'regex:/^0[567]\d{8}$/'],
            'club_id' => ['required', 'exists:clubs,id'],
            'category_id' => ['required', 'exists:categories,id'],
            'group_id' => ['nullable', 'exists:groups,id'],
            /**
             * Monthly fee in DZD. 0 makes the student exempt (unlimited sessions).
             *
             * @example 1000
             */
            'subscription' => ['required', 'numeric'],
            'memorization_direction' => ['nullable', 'in:ascending,descending'],
            /** The yearly insurance was paid at registration. Only read when creating. */
            'insurance' => ['nullable', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'first_name.required' => 'الاسم مطلوب',
            'last_name.required' => 'اللقب مطلوب',
            'gender.required' => 'الجنس مطلوب',
            'gender.in' => 'الجنس يجب ان يكون ذكر او انثى',
            'birthdate.required' => 'تاريخ الميلاد مطلوب',
            'birthdate.date_format' => 'يرجى ادخال تاريخ الميلاد بصيغة صحيحة',
            'birthdate.before' => 'تاريخ الميلاد يجب أن يكون بين 3 سنوات و 100 سنة',
            'birthdate.after' => 'تاريخ الميلاد يجب أن يكون بين 3 سنوات و 100 سنة',
            'social_status.required' => 'الحالة الاجتماعية مطلوبة',
            'social_status.in' => 'الحالة الاجتماعية غير صالحة',
            'father.phone.required_without' => 'مطلوب: رقم واحد على الأقل',
            'mother.phone.required_without' => 'مطلوب: رقم واحد على الأقل',
            'father.phone.regex' => 'رقم الهاتف غير صالح',
            'mother.phone.regex' => 'رقم الهاتف غير صالح',
            'club_id.required' => 'النادي مطلوب',
            'club_id.exists' => 'النادي غير موجود',
            'category_id.required' => 'الفئة مطلوبة',
            'category_id.exists' => 'الفئة غير موجودة',
            'group_id.exists' => 'الفوج غير موجود',
            'subscription.required' => 'الاشتراك الشهري مطلوب',
            'subscription.numeric' => 'الاشتراك الشهري يجب أن يكون رقمًا',
        ];
    }

    /**
     * The validated data under the keys the shared student actions read.
     *
     * @return array<string, mixed>
     */
    public function formData(): array
    {
        $data = $this->validated() + [
            'chronic_disease' => null,
            'family_status' => null,
            'group_id' => null,
            'memorization_direction' => null,
            'father' => null,
            'mother' => null,
        ];

        foreach (self::FORM_KEYS as $apiKey => $formKey) {
            $data[$formKey] = $data[$apiKey];
            unset($data[$apiKey]);
        }

        $data['insurance'] = $this->boolean('insurance');
        $data['birthdate'] = Carbon::parse($data['birthdate']);

        return $data;
    }

    /**
     * Put an error raised under a web form key back on the API field.
     *
     * @param  array<string, array<int, string>>  $errors
     * @return array<string, array<int, string>>
     */
    public static function apiErrors(array $errors): array
    {
        $apiKeys = array_flip(self::FORM_KEYS);

        return collect($errors)->mapWithKeys(fn (array $messages, string $key): array => [$apiKeys[$key] ?? $key => $messages])->all();
    }
}
