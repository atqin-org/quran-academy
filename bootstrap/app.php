<?php

use App\Http\Middleware\EnsurePasswordChangedForApi;
use App\Http\Middleware\ForcePasswordChange;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->web(append: [
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->alias([
            'force-password' => ForcePasswordChange::class,
            'api.password-changed' => EnsurePasswordChangedForApi::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->shouldRenderJsonWhen(fn (Request $request): bool => $request->is('api/*') || $request->expectsJson());

        // Web pages show the app's own error page. JSON clients and debug mode keep Laravel's output.
        $exceptions->respond(function (Response $response, Throwable $exception, Request $request): Response {
            $status = $response->getStatusCode();

            if (config('app.debug') || ! in_array($status, [403, 404, 419, 500, 503], true)
                || $request->is('api/*') || ($request->expectsJson() && ! $request->inertia())) {
                return $response;
            }

            return Inertia::render('Error', ['status' => $status, 'time' => now()->format('d/m/Y H:i:s')])
                ->toResponse($request)
                ->setStatusCode($status);
        });
    })->create();
