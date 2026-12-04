<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\StoreRepetitionsRequest;
use App\Models\Student;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class UpdateRepetitionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Same payload as the web route, with the student taken from the URL.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $rules = StoreRepetitionsRequest::sectionRules();

        $rules['sections.*.tester_student_id'][] = function (string $attribute, mixed $value, Closure $fail): void {
            $student = $this->route('student');
            $studentId = $student instanceof Student ? $student->id : (int) $student;

            if ($value !== null && (int) $value === $studentId) {
                $fail('لا يمكن للطالب أن يختبر نفسه');
            }
        };

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return StoreRepetitionsRequest::sectionMessages();
    }
}
