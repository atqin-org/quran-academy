<?php

namespace App\Providers;

use App\Http\Middleware\EnsurePasswordChangedForApi;
use App\Models\Attendance;
use App\Models\ClubCategorySession;
use App\Models\Group;
use App\Models\Payment;
use App\Models\ProgramSession;
use App\Models\Student;
use App\Models\User;
use App\Observers\AttendanceObserver;
use App\Observers\ClubCategorySessionObserver;
use App\Observers\GroupObserver;
use App\Observers\PaymentObserver;
use App\Observers\ProgramSessionObserver;
use App\Observers\StudentObserver;
use Barryvdh\Debugbar\Facades\Debugbar;
use Dedoc\Scramble\Scramble;
use Dedoc\Scramble\Support\Generator\OpenApi;
use Dedoc\Scramble\Support\Generator\Operation;
use Dedoc\Scramble\Support\Generator\Response;
use Dedoc\Scramble\Support\Generator\Schema;
use Dedoc\Scramble\Support\Generator\SecurityScheme;
use Dedoc\Scramble\Support\Generator\Types\ObjectType;
use Dedoc\Scramble\Support\Generator\Types\StringType;
use Dedoc\Scramble\Support\RouteInfo;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\AliasLoader;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        if ($this->app->environment('local')) {
            if (class_exists(\Laravel\Telescope\TelescopeServiceProvider::class)) {
                $this->app->register(\Laravel\Telescope\TelescopeServiceProvider::class);
                $this->app->register(TelescopeServiceProvider::class);
            }

            if (class_exists(Debugbar::class)) {
                $loader = AliasLoader::getInstance();
                $loader->alias('Debugbar', Debugbar::class);
            }
        }
    }

    /**
     * Document the 403 every gated API route can return, merged with the
     * access-scope 403 so one response covers both cases.
     */
    private function documentPasswordChangeGate(Operation $operation, RouteInfo $routeInfo): void
    {
        $isGated = in_array('api.password-changed', $routeInfo->route->gatherMiddleware(), true)
            && ! in_array($routeInfo->route->getName(), EnsurePasswordChangedForApi::ALLOWED_ROUTES, true);

        if (! $isGated) {
            return;
        }

        $body = (new ObjectType)
            ->addProperty('message', (new StringType)->setDescription('Arabic message for the user.')->example(EnsurePasswordChangedForApi::ERROR_MESSAGE))
            ->addProperty('code', (new StringType)
                ->enum([EnsurePasswordChangedForApi::ERROR_CODE])
                ->setDescription('Present only when the user must change their password first. Absent for an access-scope refusal.'))
            ->setRequired(['message']);

        $operation->addResponse(
            Response::make(403)
                ->setDescription('Outside the user\'s access scope, or `code: password_change_required` while `must_change_password` is true.')
                ->setContent('application/json', Schema::fromType($body))
        );
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (env('APP_ENV') !== 'local') {
            URL::forceScheme('https');
            $this->app['request']->server->set('HTTPS', 'on');
        }

        Student::observe(StudentObserver::class);
        Group::observe(GroupObserver::class);
        ClubCategorySession::observe(ClubCategorySessionObserver::class);
        Attendance::observe(AttendanceObserver::class);
        ProgramSession::observe(ProgramSessionObserver::class);
        Payment::observe(PaymentObserver::class);

        Gate::define('viewApiDocs', fn (User $user): bool => $user->isAdmin());

        Scramble::configure()
            ->withDocumentTransformers(function (OpenApi $openApi): void {
                $openApi->secure(
                    SecurityScheme::http('bearer')->setDescription('The `token` returned by `POST /auth/login`, sent as `Authorization: Bearer <token>`.')
                );
            })
            ->withOperationTransformers(function (Operation $operation, RouteInfo $routeInfo): void {
                $this->documentPasswordChangeGate($operation, $routeInfo);
            });

        ResetPassword::toMailUsing(function ($notifiable, string $token): MailMessage {
            $url = url(route('password.reset', [
                'token' => $token,
                'email' => $notifiable->getEmailForPasswordReset(),
            ], false));

            $count = config('auth.passwords.'.config('auth.defaults.passwords').'.expire');

            return (new MailMessage)
                ->subject('إعادة تعيين كلمة السر')
                ->view('emails.reset-password', [
                    'notifiable' => $notifiable,
                    'url' => $url,
                    'count' => $count,
                ]);
        });
    }
}
