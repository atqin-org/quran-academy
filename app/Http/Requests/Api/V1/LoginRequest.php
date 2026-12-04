<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Auth\LoginRequest as WebLoginRequest;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * Token login for the mobile app. Shares the web login's rate limiting,
 * but validates credentials without starting a session.
 */
class LoginRequest extends WebLoginRequest
{
    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            /**
             * The account's email address. Labelled "البريد الإلكتروني" in the app.
             *
             * @example teacher@example.com
             */
            'email' => ['required', 'string', 'email'],
            /** @example N3w-Passw0rd! */
            'password' => ['required', 'string'],
            /**
             * A label for this device, stored as the token's name.
             *
             * @example Pixel 8
             */
            'device_name' => ['required', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'email.required' => 'البريد الإلكتروني مطلوب',
            'email.email' => 'البريد الإلكتروني غير صالح',
            'password.required' => 'كلمة المرور مطلوبة',
            'device_name.required' => 'اسم الجهاز مطلوب',
            'device_name.max' => 'اسم الجهاز طويل جدًا',
        ];
    }

    /**
     * Validate the credentials and return the matching user.
     *
     * @throws ValidationException
     */
    public function authenticateUser(): User
    {
        $this->ensureIsNotRateLimited();

        $credentials = $this->only('email', 'password');

        if (! Auth::guard('web')->validate($credentials)) {
            RateLimiter::hit($this->throttleKey());

            throw ValidationException::withMessages([
                'email' => trans('auth.failed'),
            ]);
        }

        RateLimiter::clear($this->throttleKey());

        return User::query()->where('email', $this->string('email'))->firstOrFail();
    }
}
