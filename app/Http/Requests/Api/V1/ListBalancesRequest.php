<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class ListBalancesRequest extends FormRequest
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
             * `out`: no credits left or owing. `low`: 1 or 2 left. `ok`: more than 2, or exempt.
             *
             * @default all
             */
            'balance' => ['nullable', 'in:all,out,low,ok'],
            /** Part of the name. */
            'search' => ['nullable', 'string', 'max:100'],
            /** @default 20 */
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            /** @default 1 */
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
