<?php

namespace App\Http\Requests;

use App\Actions\DataReset\ResetStudentDataAction;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ResetStudentDataRequest extends FormRequest
{
    /**
     * What the admin types to confirm a reset.
     */
    public const CONFIRMATION = 'تصفير';

    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'scope' => ['required', 'array'],
            'scope.all' => ['sometimes', 'boolean'],
            'scope.club_id' => ['nullable', 'integer', 'exists:clubs,id'],
            'scope.category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'scope.group_id' => ['nullable', 'integer', 'exists:groups,id'],
            'scope.student_ids' => ['sometimes', 'array', 'max:1000'],
            'scope.student_ids.*' => ['integer', 'exists:students,id'],

            'options' => ['required', 'array'],
            'options.attendance' => ['sometimes', 'boolean'],
            'options.refund_credits' => ['sometimes', 'boolean'],
            'options.memorization_records' => ['sometimes', 'boolean'],
            'options.memorization_position' => ['sometimes', 'boolean'],
            'options.repetitions' => ['sometimes', 'boolean'],
            'options.credits' => ['nullable', Rule::in([
                ResetStudentDataAction::CREDITS_ZERO,
                ResetStudentDataAction::CREDITS_VALUE,
                ResetStudentDataAction::CREDITS_RECALCULATE,
            ])],
            'options.credits_value' => ['nullable', 'integer', 'between:-1000,1000', 'required_if:options.credits,'.ResetStudentDataAction::CREDITS_VALUE],
            'options.from' => ['nullable', 'date_format:Y-m-d'],
            'options.to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:options.from'],

            'backup' => ['sometimes', 'boolean'],
            'confirmation' => $this->routeIs('admin.dataReset.apply') ? ['required', Rule::in([self::CONFIRMATION])] : ['nullable'],
        ];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $scope = (array) $this->input('scope', []);
                $named = array_filter((array) ($scope['student_ids'] ?? []));

                if ($named === [] && empty($scope['club_id']) && empty($scope['category_id']) && empty($scope['group_id']) && ! $this->boolean('scope.all')) {
                    $validator->errors()->add('scope', 'اختر من تريد تصحيح بياناتهم: ناديًا أو طلابًا بعينهم.');
                }

                $options = (array) $this->input('options', []);
                $chosen = array_filter([
                    $this->boolean('options.attendance'),
                    $this->boolean('options.memorization_records'),
                    $this->boolean('options.memorization_position'),
                    $this->boolean('options.repetitions'),
                    ! empty($options['credits']),
                ]);

                if ($chosen === []) {
                    $validator->errors()->add('options', 'اختر ما تريد تصحيحه.');
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'scope.required' => 'اختر من تريد تصحيح بياناتهم.',
            'scope.club_id.exists' => 'النادي غير موجود',
            'scope.category_id.exists' => 'الفئة غير موجودة',
            'scope.group_id.exists' => 'الفوج غير موجود',
            'scope.student_ids.max' => 'عدد الطلاب المختارين كبير جدًا. اختر النادي أو الفئة بدلًا من ذلك.',
            'scope.student_ids.*.exists' => 'أحد الطلاب المختارين غير موجود',
            'options.required' => 'اختر ما تريد تصحيحه.',
            'options.credits.in' => 'طريقة تصحيح الرصيد غير صالحة',
            'options.credits_value.required_if' => 'اكتب عدد الحصص',
            'options.credits_value.integer' => 'عدد الحصص يجب أن يكون رقمًا صحيحًا',
            'options.credits_value.between' => 'عدد الحصص يجب أن يكون بين -1000 و1000',
            'options.from.date_format' => 'تاريخ البداية غير صالح',
            'options.to.date_format' => 'تاريخ النهاية غير صالح',
            'options.to.after_or_equal' => 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية',
            'confirmation.required' => 'اكتب «'.self::CONFIRMATION.'» للتأكيد.',
            'confirmation.in' => 'اكتب «'.self::CONFIRMATION.'» للتأكيد.',
        ];
    }

    /**
     * @return array{all: bool, club_id: int|null, category_id: int|null, group_id: int|null, student_ids: array<int, int>}
     */
    public function scope(): array
    {
        return [
            'all' => $this->boolean('scope.all'),
            'club_id' => $this->integer('scope.club_id') ?: null,
            'category_id' => $this->integer('scope.category_id') ?: null,
            'group_id' => $this->integer('scope.group_id') ?: null,
            'student_ids' => array_values(array_map('intval', array_filter((array) $this->input('scope.student_ids', [])))),
        ];
    }

    /**
     * @return array{attendance: bool, refund_credits: bool, memorization_records: bool, memorization_position: bool, repetitions: bool, credits: string|null, credits_value: int|null, from: string|null, to: string|null}
     */
    public function options(): array
    {
        return [
            'attendance' => $this->boolean('options.attendance'),
            'refund_credits' => $this->boolean('options.refund_credits', true),
            'memorization_records' => $this->boolean('options.memorization_records'),
            'memorization_position' => $this->boolean('options.memorization_position'),
            'repetitions' => $this->boolean('options.repetitions'),
            'credits' => $this->input('options.credits') ?: null,
            'credits_value' => $this->input('options.credits_value') === null ? null : $this->integer('options.credits_value'),
            'from' => $this->input('options.from') ?: null,
            'to' => $this->input('options.to') ?: null,
        ];
    }
}
