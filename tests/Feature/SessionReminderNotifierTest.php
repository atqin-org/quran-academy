<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\DevicePushToken;
use App\Models\NotificationPreference;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\User;
use App\Notifications\Registry;
use App\Notifications\Sessions\SessionAttendanceReminder;
use App\Notifications\Sessions\SessionStartingSoon;
use App\Services\Notifications\SessionReminderNotifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

uses(RefreshDatabase::class);

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-08-16 13:00:00'));

    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->program = Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);

    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->teacher->clubs()->attach($this->club);
});

afterEach(fn () => Carbon::setTestNow());

function reminderSession(Program $program, string $startTime, array $attributes = []): ProgramSession
{
    return ProgramSession::factory()->create(array_merge([
        'program_id' => $program->id,
        'session_date' => '2026-08-16',
        'start_time' => $startTime,
        'end_time' => null,
        'status' => 'scheduled',
    ], $attributes));
}

it('sends a starting-soon reminder within 30 minutes of the start', function () {
    Notification::fake();
    $soon = reminderSession($this->program, '13:30');
    reminderSession($this->program, '13:31');

    $result = app(SessionReminderNotifier::class)->sendDue();

    expect($result)->toBe(['starting_soon' => 1, 'attendance_reminder' => 0]);
    Notification::assertSentTo($this->teacher, SessionStartingSoon::class, fn ($n) => $n->context['id'] === $soon->id);
});

it('sends an attendance reminder for a started session with no attendance', function () {
    Notification::fake();
    $started = reminderSession($this->program, '12:45');
    $recorded = reminderSession($this->program, '12:50');
    Attendance::factory()->create(['session_id' => $recorded->id]);
    reminderSession($this->program, '12:29');

    $result = app(SessionReminderNotifier::class)->sendDue();

    expect($result)->toBe(['starting_soon' => 0, 'attendance_reminder' => 1]);
    Notification::assertSentTo($this->teacher, SessionAttendanceReminder::class, fn ($n) => $n->context['id'] === $started->id);
});

it('skips canceled, other-day and time-less sessions', function () {
    Notification::fake();
    reminderSession($this->program, '13:15', ['status' => 'canceled']);
    reminderSession($this->program, '13:15', ['session_date' => '2026-08-17']);
    reminderSession($this->program, '13:15', ['start_time' => null]);

    expect(app(SessionReminderNotifier::class)->sendDue())->toBe(['starting_soon' => 0, 'attendance_reminder' => 0]);
    Notification::assertNothingSent();
});

it('only reminds users who can access the session', function () {
    Notification::fake();
    $outsider = User::factory()->create(['role' => 'teacher']);
    $outsider->clubs()->attach(Club::factory()->create());
    $admin = User::factory()->create(['role' => 'admin']);
    reminderSession($this->program, '13:20');

    app(SessionReminderNotifier::class)->sendDue();

    Notification::assertSentTo([$this->teacher, $admin], SessionStartingSoon::class);
    Notification::assertNotSentTo($outsider, SessionStartingSoon::class);
});

it('sends each reminder once even after it was read', function () {
    reminderSession($this->program, '13:20');
    $notifier = app(SessionReminderNotifier::class);

    $notifier->sendDue();
    $this->teacher->unreadNotifications()->update(['read_at' => now()]);
    Carbon::setTestNow(Carbon::parse('2026-08-16 13:05:00'));
    $second = $notifier->sendDue();

    expect($second['starting_soon'])->toBe(0)
        ->and($this->teacher->notifications()->where('type', Registry::SESSION_STARTING_SOON)->count())->toBe(1);
});

it('pushes the reminder to the user devices', function () {
    Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
    DevicePushToken::factory()->create(['user_id' => $this->teacher->id]);
    reminderSession($this->program, '13:20');

    app(SessionReminderNotifier::class)->sendDue();

    Http::assertSent(fn ($request) => json_decode($request->body(), true)[0]['data']['type'] === Registry::SESSION_STARTING_SOON);
});

it('respects a user who turned the reminder off', function () {
    Http::fake();
    DevicePushToken::factory()->create(['user_id' => $this->teacher->id]);
    NotificationPreference::create([
        'user_id' => $this->teacher->id,
        'type' => Registry::SESSION_STARTING_SOON,
        'in_app' => false,
        'email' => false,
        'push' => false,
    ]);
    reminderSession($this->program, '13:20');

    app(SessionReminderNotifier::class)->sendDue();

    Http::assertNothingSent();
    expect($this->teacher->notifications()->count())->toBe(0);
});

it('runs from the scheduled command', function () {
    Notification::fake();
    reminderSession($this->program, '13:20');

    $this->artisan('notifications:session-reminders')
        ->expectsOutput('starting_soon: 1, attendance_reminder: 0')
        ->assertSuccessful();
});
