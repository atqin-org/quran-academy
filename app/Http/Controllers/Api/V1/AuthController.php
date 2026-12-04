<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ForgotPasswordRequest;
use App\Http\Requests\Api\V1\LoginRequest;
use App\Http\Requests\ForcePasswordChangeRequest;
use App\Http\Resources\V1\UserResource;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

#[Group('Auth', 'Sign in, sign out, the current user and passwords. Tokens are Sanctum personal access tokens that do not expire.', weight: 1)]
class AuthController extends Controller
{
    /**
     * Log in.
     *
     * Exchanges an email and password for a personal access token. Send it on every other request as
     * `Authorization: Bearer <token>`. Each call issues a new token, so log out before logging in again
     * on the same device.
     *
     * After 5 wrong passwords for the same email and IP the account is locked for a while; the 422
     * message then says how many seconds to wait. Accounts that never accepted their invitation are refused.
     *
     * If `user.must_change_password` is true, send the user to a "change password" screen
     * (`PUT /auth/password`) before anything else.
     *
     * @unauthenticated
     *
     * @response array{token: string, user: UserResource}
     *
     * @throws ValidationException
     */
    #[Response(422, 'Wrong credentials, account not activated yet, or temporarily locked.', examples: [
        ['message' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'errors' => ['email' => ['البريد الإلكتروني أو كلمة المرور غير صحيحة.']]],
    ])]
    public function login(LoginRequest $request): JsonResponse
    {
        $user = $request->authenticateUser();

        if ($user->isPending()) {
            throw ValidationException::withMessages([
                'email' => 'هذا الحساب لم يقم بتفعيل كلمة المرور بعد. تحقق من رسالة الدعوة.',
            ]);
        }

        $token = $user->createToken($request->string('device_name'))->plainTextToken;

        return response()->json([
            /**
             * Bearer token. Store it securely (e.g. SecureStore); it is shown only once.
             *
             * @example 1|Xa8sZp3kQ9vLm2Rt7yWc4bN6dHf0gJe5uIo1KlMn
             */
            'token' => $token,
            'user' => new UserResource($user),
        ]);
    }

    /**
     * Log out.
     *
     * Revokes the token used for this request and unregisters the push tokens registered with it, so the
     * device stops receiving notifications. Other devices of the same account stay signed in.
     *
     * @response array{message: string}
     */
    public function logout(Request $request): JsonResponse
    {
        $accessToken = $request->user()->currentAccessToken();

        $request->user()->pushTokens()->where('personal_access_token_id', $accessToken->id)->delete();
        $accessToken->delete();

        return response()->json([
            /** @example تم تسجيل الخروج */
            'message' => 'تم تسجيل الخروج',
        ]);
    }

    /**
     * Current user.
     *
     * The signed-in user and the clubs they can access. Still available while a password change is pending,
     * so the app can read `must_change_password` on start-up.
     */
    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    /**
     * Send a password reset link.
     *
     * Emails the same reset link as the web app. The reset itself happens on the web page the email links to,
     * after which the user logs in again from the app.
     *
     * @unauthenticated
     *
     * @response array{message: string}
     *
     * @throws ValidationException
     */
    #[Response(422, 'No account with that email, or a link was requested too recently.', examples: [
        ['message' => 'لا يوجد حساب مرتبط بهذا البريد الإلكتروني.', 'errors' => ['email' => ['لا يوجد حساب مرتبط بهذا البريد الإلكتروني.']]],
    ])]
    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $status = Password::sendResetLink($request->only('email'));

        if ($status !== Password::RESET_LINK_SENT) {
            throw ValidationException::withMessages(['email' => [trans($status)]]);
        }

        return response()->json([
            /** @example تم إرسال رابط إعادة تعيين كلمة السر إلى بريدك الإلكتروني. */
            'message' => trans($status),
        ]);
    }

    /**
     * Change password.
     *
     * Sets a new password and clears `must_change_password`. The current token stays valid.
     * The new password needs at least 8 characters with upper- and lower-case letters, a digit and a symbol,
     * and must differ from the current one.
     */
    public function updatePassword(ForcePasswordChangeRequest $request): UserResource
    {
        $user = $request->user();

        $user->forceFill([
            'password' => $request->validated('password'),
            'must_change_password' => false,
            'password_set_at' => now(),
        ])->save();

        return new UserResource($user);
    }
}
