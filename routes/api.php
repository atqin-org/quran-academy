<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\NotificationSettingsController;
use App\Http\Controllers\Api\V1\PaymentController;
use App\Http\Controllers\Api\V1\ProgramController;
use App\Http\Controllers\Api\V1\QuranController;
use App\Http\Controllers\Api\V1\ServerController;
use App\Http\Controllers\Api\V1\SessionController;
use App\Http\Controllers\Api\V1\SessionStudentController;
use App\Http\Controllers\Api\V1\StatisticsController;
use App\Http\Controllers\Api\V1\StudentController;
use App\Http\Controllers\Api\V1\StudentOptionsController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('api.v1.')->group(function () {
    Route::get('/server', [ServerController::class, 'show'])
        ->middleware('throttle:60,1')
        ->name('server');

    Route::get('/app-release', [ServerController::class, 'appRelease'])
        ->middleware('throttle:60,1')
        ->name('app-release');

    Route::middleware('throttle:6,1')->group(function () {
        Route::post('/auth/login', [AuthController::class, 'login'])->name('auth.login');
        Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->name('auth.forgot-password');
    });

    Route::middleware(['auth:sanctum', 'api.password-changed'])->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::put('/auth/password', [AuthController::class, 'updatePassword'])->name('auth.password');
        Route::get('/me', [AuthController::class, 'me'])->name('me');

        Route::post('/me/push-tokens', [NotificationSettingsController::class, 'storePushToken'])->name('me.push-tokens.store');
        Route::delete('/me/push-tokens', [NotificationSettingsController::class, 'destroyPushToken'])->name('me.push-tokens.destroy');
        Route::get('/me/notification-preferences', [NotificationSettingsController::class, 'preferences'])->name('me.notification-preferences');
        Route::put('/me/notification-preferences', [NotificationSettingsController::class, 'updatePreferences'])->name('me.notification-preferences.update');

        Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
        Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead'])->name('notifications.read');

        Route::get('/quran/ahzab', [QuranController::class, 'ahzab'])->name('quran.ahzab');
        Route::get('/subjects', [ProgramController::class, 'subjects'])->name('subjects.index');
        Route::get('/programs', [ProgramController::class, 'index'])->name('programs.index');
        Route::post('/programs', [ProgramController::class, 'store'])->name('programs.store');
        Route::get('/programs/{program}', [ProgramController::class, 'show'])->name('programs.show');
        Route::put('/programs/{program}', [ProgramController::class, 'update'])->name('programs.update');
        Route::delete('/programs/{program}', [ProgramController::class, 'destroy'])->name('programs.destroy');
        Route::post('/programs/{program}/sessions', [SessionController::class, 'store'])->name('programs.sessions.store');
        Route::get('/student-options', [StudentOptionsController::class, 'index'])->name('student-options');
        Route::get('/groups', [StudentOptionsController::class, 'groups'])->name('groups.index');

        Route::get('/sessions', [SessionController::class, 'index'])->name('sessions.index');
        Route::get('/sessions/{session}', [SessionController::class, 'show'])->name('sessions.show');
        Route::put('/sessions/{session}', [SessionController::class, 'update'])->name('sessions.update');
        Route::post('/sessions/{session}/cancel', [SessionController::class, 'cancel'])->name('sessions.cancel');
        Route::put('/sessions/{session}/optional', [SessionController::class, 'optional'])->name('sessions.optional');

        Route::put('/sessions/{session}/attendances/{student}', [SessionStudentController::class, 'updateStatus'])
            ->withTrashed()
            ->name('sessions.attendances.update');
        Route::delete('/sessions/{session}/attendances/{student}', [SessionStudentController::class, 'clearStatus'])
            ->withTrashed()
            ->name('sessions.attendances.clear');
        Route::put('/sessions/{session}/attendances/{student}/memorization', [SessionStudentController::class, 'updateMemorization'])
            ->withTrashed()
            ->name('sessions.attendances.memorization');
        Route::put('/sessions/{session}/students/{student}/repetitions', [SessionStudentController::class, 'updateRepetitions'])
            ->withTrashed()
            ->name('sessions.students.repetitions');

        Route::get('/students', [StudentController::class, 'index'])->name('students.index');
        Route::post('/students', [StudentController::class, 'store'])->name('students.store');
        Route::put('/students/{student}', [StudentController::class, 'update'])->name('students.update');
        Route::delete('/students/{student}', [StudentController::class, 'destroy'])->name('students.destroy');
        Route::post('/students/{student}/restore', [StudentController::class, 'restore'])
            ->withTrashed()
            ->name('students.restore');
        Route::get('/students/{student}', [StudentController::class, 'show'])
            ->withTrashed()
            ->name('students.show');

        Route::get('/payments/balances', [PaymentController::class, 'balances'])->name('payments.balances');
        Route::get('/students/{student}/payments', [PaymentController::class, 'index'])->name('students.payments.index');
        Route::post('/students/{student}/payments', [PaymentController::class, 'store'])->name('students.payments.store');

        Route::get('/statistics/summary', [StatisticsController::class, 'summary'])->name('statistics.summary');
    });
});
