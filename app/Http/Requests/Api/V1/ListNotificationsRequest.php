<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class ListNotificationsRequest extends FormRequest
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
            /** @default all */
            'filter' => ['nullable', 'in:all,unread'],
            /** @default 20 */
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            /** @default 1 */
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
