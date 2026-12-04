<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * API counterpart of ForcePasswordChange: blocks token requests with a
 * machine-readable 403 instead of redirecting to a web page.
 */
class EnsurePasswordChangedForApi
{
    /**
     * Routes that remain accessible while a user is forced to change their password.
     *
     * @var array<int, string>
     */
    public const ALLOWED_ROUTES = [
        'api.v1.me',
        'api.v1.auth.password',
        'api.v1.auth.logout',
    ];

    public const ERROR_CODE = 'password_change_required';

    public const ERROR_MESSAGE = 'يجب تغيير كلمة المرور قبل المتابعة.';

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->must_change_password) {
            $routeName = $request->route()?->getName();

            if (! in_array($routeName, self::ALLOWED_ROUTES, true)) {
                return response()->json([
                    'message' => self::ERROR_MESSAGE,
                    'code' => self::ERROR_CODE,
                ], Response::HTTP_FORBIDDEN);
            }
        }

        return $next($request);
    }
}
