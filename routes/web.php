<?php

use App\Http\Controllers\AdminNotificationTypeController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\ClubCategorySessionController;
use App\Http\Controllers\ClubController;
use App\Http\Controllers\DataResetController;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\LogController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\NotificationPreferenceController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PersonnelController;
use App\Http\Controllers\PersonnelInviteSettingsController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProgramController;
use App\Http\Controllers\ProgramSessionController;
use App\Http\Controllers\StatisticsController;
use App\Http\Controllers\StudentResourceController;
use App\Http\Middleware\AdminMiddleware;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth', 'verified', 'force-password'])->group(function () {
    // Merge-and-force-delete flow for duplicate students. Declared before the
    // resource so the literal `merge-candidates` segment does not get matched
    // as the `{student}` parameter of `students.show`.
    Route::get('/students/merge-candidates', [StudentResourceController::class, 'mergeCandidates'])
        ->name('students.mergeCandidates')
        ->middleware(AdminMiddleware::class);

    Route::resource('/students', StudentResourceController::class)->except(['update']);
    Route::post('/students/{student}', [StudentResourceController::class, 'update'])->name('students.update');
    Route::put('/students/ahzab/{student}', [StudentResourceController::class, 'ahzab'])->name('students.ahzab');
    Route::put('/students/{student}/direction', [StudentResourceController::class, 'updateDirection'])->name('students.direction');
    Route::get('/studentsExport', [StudentResourceController::class, 'export'])->name('students.export');
    Route::post('/students/{student}/restore', [StudentResourceController::class, 'restore'])->name('students.restore')->middleware(AdminMiddleware::class);
    Route::delete('/students/{student}/force-delete', [StudentResourceController::class, 'forceDelete'])->name('students.forceDelete')->middleware(AdminMiddleware::class);
    Route::get('/students/{student}/activity-log', [StudentResourceController::class, 'activityLog'])
        ->name('students.activityLog')
        ->middleware(AdminMiddleware::class);
    Route::get('/students/{trashed}/merge-payload/{canonical}', [StudentResourceController::class, 'mergePayload'])
        ->name('students.mergePayload')
        ->middleware(AdminMiddleware::class);
    Route::post('/students/{trashed}/merge-and-delete/{canonical}', [StudentResourceController::class, 'mergeAndDelete'])
        ->name('students.mergeAndDelete')
        ->middleware(AdminMiddleware::class);

    Route::get('/students/{student}/payment', [PaymentController::class, 'show'])->name('students.payment.show');
    Route::post('/students/{student}/payment', [PaymentController::class, 'store'])->name('students.payment.store');

    Route::resource('/personnels', PersonnelController::class)
        ->middleware(AdminMiddleware::class);
    Route::post('/personnels/{personnel}', [PersonnelController::class, 'update'])
        ->name('personnels.update.post')
        ->middleware(AdminMiddleware::class);
    Route::post('/personnels/{personnel}/restore', [PersonnelController::class, 'restore'])
        ->name('personnels.restore')
        ->middleware(AdminMiddleware::class);
    Route::post('/personnels/{personnel}/resend-invite', [PersonnelController::class, 'resendInvite'])
        ->name('personnels.resend-invite')
        ->middleware(AdminMiddleware::class);
    Route::post('/personnels/{personnel}/copy-invite-link', [PersonnelController::class, 'copyInviteLink'])
        ->name('personnels.copy-invite-link')
        ->middleware(AdminMiddleware::class);

    Route::middleware(AdminMiddleware::class)->group(function () {
        Route::get('/settings/personnel-invite', [PersonnelInviteSettingsController::class, 'index'])
            ->name('settings.personnel-invite.edit');
        Route::put('/settings/personnel-invite', [PersonnelInviteSettingsController::class, 'update'])
            ->name('settings.personnel-invite.update');
    });

    Route::get('/system/backup', function () {
        return Inertia::render('Dashboard/System/BackupDatabase');
    })->middleware(AdminMiddleware::class);

    // Backup Routes - Admin Only
    Route::middleware(AdminMiddleware::class)->prefix('backup')->group(function () {
        Route::post('/', [BackupController::class, 'backup'])->name('backup.create');
        Route::get('/', [BackupController::class, 'index'])->name('backup.index');
        Route::get('/download/{filename}', [BackupController::class, 'download'])
            ->name('backup.download')
            ->where('filename', '[\d]{4}-[\d]{2}-[\d]{2}-[\d]{2}-[\d]{2}-[\d]{2}(-(manual|scheduled))?\.zip');
        Route::delete('/', [BackupController::class, 'destroy'])->name('backup.destroy');
        Route::post('/restore', [BackupController::class, 'restore'])->name('backup.restore');
        Route::get('/settings', [BackupController::class, 'getSettings'])->name('backup.settings');
        Route::put('/settings', [BackupController::class, 'updateSettings'])->name('backup.settings.update');
    });

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::put('/profile/notifications', [NotificationPreferenceController::class, 'update'])->name('profile.notifications.update');

    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.readAll');
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead'])->name('notifications.read');
    Route::delete('/notifications/{id}', [NotificationController::class, 'destroy'])->name('notifications.destroy');

    Route::middleware(AdminMiddleware::class)->group(function () {
        Route::get('/system/notification-types', [AdminNotificationTypeController::class, 'index'])->name('admin.notificationTypes.index');
        Route::put('/system/notification-types', [AdminNotificationTypeController::class, 'update'])->name('admin.notificationTypes.update');
    });

    Route::get('/system/logs', [LogController::class, 'index'])->name('admin.logs.index')->middleware(AdminMiddleware::class);

    // Clearing or correcting wrongly recorded data. Admins only, and on the website only.
    Route::middleware(AdminMiddleware::class)->prefix('system/data-reset')->name('admin.dataReset.')->group(function () {
        Route::get('/', [DataResetController::class, 'index'])->name('index');
        Route::get('/students', [DataResetController::class, 'students'])->name('students');
        Route::post('/preview', [DataResetController::class, 'preview'])->name('preview');
        Route::post('/', [DataResetController::class, 'apply'])->name('apply');
        Route::put('/credits', [DataResetController::class, 'credits'])->name('credits');
    });

    // ---------------------------
    // Statistics Routes (Admin Only)
    // ---------------------------
    Route::middleware(AdminMiddleware::class)->prefix('statistics')->name('statistics.')->group(function () {
        Route::get('/', [StatisticsController::class, 'index'])->name('index');
        Route::get('/data', [StatisticsController::class, 'getData'])->name('data');
        Route::put('/layout', [StatisticsController::class, 'updateLayout'])->name('layout.update');
        Route::delete('/layout', [StatisticsController::class, 'resetLayout'])->name('layout.reset');
    });

    // ---------------------------
    // Clubs Routes
    // ---------------------------
    Route::prefix('clubs')->name('clubs.')->group(function () {
        Route::get('/', [ClubController::class, 'index'])->name('index');
        Route::get('/create', [ClubController::class, 'create'])->name('create');
        Route::post('/', [ClubController::class, 'store'])->name('store');
        Route::get('/{club}/edit', [ClubController::class, 'edit'])->name('edit');
        Route::post('/{club}', [ClubController::class, 'update'])->name('update');
        Route::delete('/{club}', [ClubController::class, 'destroy'])->name('destroy');
        Route::post('/{club}/restore', [ClubController::class, 'restore'])->name('restore');

        // Session configuration routes
        Route::get('/{club}/sessions-config', [ClubCategorySessionController::class, 'edit'])->name('sessions-config.edit');
        Route::put('/{club}/sessions-config', [ClubCategorySessionController::class, 'update'])->name('sessions-config.update');
    });

    // ---------------------------
    // Groups Routes
    // ---------------------------
    Route::prefix('groups')->name('groups.')->group(function () {
        Route::get('/api', [GroupController::class, 'getGroups'])->name('index');
        Route::get('/club/{club}/{category?}', [GroupController::class, 'clubGroups'])->name('clubGroups');
        Route::get('/club/{club}/{category}/attendance-export', [GroupController::class, 'exportAttendance'])->name('attendanceExport');
        Route::get('/manage/{club}/{category}', [GroupController::class, 'manage'])->name('manage');
        Route::post('/', [GroupController::class, 'store'])->name('store');
        Route::put('/{group}/capacity', [GroupController::class, 'updateCapacity'])->name('updateCapacity');
        Route::delete('/{group}', [GroupController::class, 'destroy'])->name('destroy');
        Route::post('/merge', [GroupController::class, 'merge'])->name('merge');
        Route::post('/transfer-student', [GroupController::class, 'transferStudent'])->name('transferStudent');
        Route::post('/bulk-transfer', [GroupController::class, 'bulkTransfer'])->name('bulkTransfer');
    });

    // ---------------------------
    // Programs Routes
    // ---------------------------
    Route::prefix('programs')->name('programs.')->group(function () {

        // Update program
        Route::post('/{program}', [ProgramController::class, 'update'])->name('update');

        // List all programs
        Route::get('/', [ProgramController::class, 'index'])->name('index');

        // Create program form
        Route::get('/create', [ProgramController::class, 'create'])->name('create');

        // Store new program
        Route::post('/', [ProgramController::class, 'store'])->name('store');

        // Show program details
        Route::get('/{program}', [ProgramController::class, 'show'])->name('show');

        // Edit program form
        Route::get('/{program}/edit', [ProgramController::class, 'edit'])->name('edit');

        // Delete program
        Route::delete('/{program}', [ProgramController::class, 'destroy'])->name('destroy');

        // Add exceptional session to program
        Route::post('/{program}/sessions', [ProgramSessionController::class, 'store'])->name('sessions.store');
    });

    // ---------------------------
    // Program Sessions Routes
    // ---------------------------
    Route::prefix('sessions')->name('sessions.')->group(function () {

        // Update session date/time
        Route::post('/{session}/update', [ProgramSessionController::class, 'update'])->name('update');

        // Cancel session
        Route::post('/{session}/cancel', [ProgramSessionController::class, 'cancel'])->name('cancel');

        // Toggle optional status
        Route::put('/{session}/optional', [ProgramSessionController::class, 'toggleOptional'])->name('toggleOptional');

        // Attendance page for a session
        Route::get('/{session}/attendance', [ProgramSessionController::class, 'attendance'])->name('attendance');

        // Record attendance
        Route::post('/{session}/attendance', [ProgramSessionController::class, 'recordAttendance'])->name('recordAttendance');
        Route::post('/{session}/attendance-bulk', [ProgramSessionController::class, 'recordAttendanceBulk'])->name('recordAttendanceBulk');

        // Record repetitions (تكرار) for a single student in the session
        Route::post('/{session}/repetitions-bulk', [ProgramSessionController::class, 'recordRepetitionsBulk'])->name('recordRepetitionsBulk');
    });
});

Route::get('/dashboard/{any}', function () {
    return Inertia::render('Dashboard/Tmp');
})->where('any', '.*');

Route::get('/', function () {
    return redirect()->route('login');
});

Route::get('/dashboard', function () {
    return redirect()->route('students.index');
})->middleware(['auth', 'verified', 'force-password'])->name('dashboard');

Route::middleware(['auth', 'verified'])->group(function () {})->middleware(AdminMiddleware::class);

require __DIR__.'/auth.php';
