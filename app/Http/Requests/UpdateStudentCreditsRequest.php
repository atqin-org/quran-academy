<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateStudentCreditsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'credits' => ['required', 'array', 'min:1', 'max:1000'],
            'credits.*.id' => ['required', 'integer', 'distinct', 'exists:students,id'],
            'credits.*.credit' => ['required', 'integer', 'between:-1000,1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'credits.required' => 'لا توجد أرصدة لحفظها',
            'credits.min' => 'لا توجد أرصدة لحفظها',
            'credits.*.id.exists' => 'أحد الطلاب غير موجود',
            'credits.*.id.distinct' => 'الطالب مكرر',
            'credits.*.credit.required' => 'اكتب عدد الحصص',
            'credits.*.credit.integer' => 'عدد الحصص يجب أن يكون رقمًا صحيحًا',
            'credits.*.credit.between' => 'عدد الحصص يجب أن يكون بين -1000 و1000',
        ];
    }
}
