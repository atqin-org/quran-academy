<?php

// Test fixtures for the mobile app's end-to-end run. Runs against a COPY of the dev database.

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;

$email = 'teacher@athar.test';

if (User::where('email', $email)->exists()) {
    echo "already seeded\n";

    return;
}

$club = Club::create(['name' => 'نادي الاختبار', 'location' => 'الرياض']);
$category = Category::create(['name' => 'فئة الاختبار', 'gender' => 'male', 'description' => 'e2e']);
$subject = Subject::first() ?? Subject::create(['name' => 'القرآن الكريم']);

$user = User::create([
    'name' => 'أبو بكر',
    'last_name' => 'الصديق',
    'email' => $email,
    'password' => 'password',
    'role' => 'teacher',
    'status' => 'active',
    'must_change_password' => false,
]);
$user->forceFill(['email_verified_at' => now()])->save();
$user->clubs()->attach($club->id);

// [first, last, direction, last_asc, last_desc, subscription, credit]
$roster = [
    ['نذير', 'مصطفاوي', 'descending', null, 46, 0, 0],
    ['عبد الله', 'الزهراني', 'descending', null, 36, 1000, 8],
    ['محمد', 'العتيبي', 'ascending', 11, null, 1000, 5],
    ['خالد', 'السبيعي', 'descending', null, 25, 0, 0],
    ['فيصل', 'الحربي', 'descending', null, null, 1000, 3],
    ['سلطان', 'الدوسري', 'descending', null, 41, 0, 0],
    ['عمر', 'القحطاني', 'ascending', 3, null, 1000, 6],
];

$students = [];
foreach ($roster as [$first, $last, $direction, $asc, $desc, $subscription, $credit]) {
    $student = new Student;
    $student->forceFill([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'first_name' => $first,
        'last_name' => $last,
        'gender' => 'male',
        'birthdate' => '2012-03-01',
        'social_status' => 'good',
        'ahzab_up' => 0,
        'ahzab_down' => 0,
        'subscription' => $subscription,
        'sessions_credit' => $credit,
        'memorization_direction' => $direction,
        'last_hizb_ascending' => $asc,
        'last_hizb_descending' => $desc,
    ])->save();
    $students[] = $student;
}

$makeProgram = fn (string $name) => Program::create([
    'name' => $name,
    'subject_id' => $subject->id,
    'club_id' => $club->id,
    'category_id' => $category->id,
    'start_date' => now()->subMonth()->toDateString(),
    'end_date' => now()->addMonths(2)->toDateString(),
    'days_of_week' => ['Mon', 'Wed', 'Fri'],
]);

$summer = $makeProgram('البرنامج الصيفي الأول');
$holiday = $makeProgram('العطلة الصيفية');

$session = fn (Program $program, string $date, ?string $start, ?string $end, string $status = 'scheduled') => ProgramSession::create([
    'program_id' => $program->id,
    'session_date' => $date,
    'start_time' => $start,
    'end_time' => $end,
    'status' => $status,
]);

$now = now();
$today = $now->toDateString();

// Two finished sessions.
$older = $session($summer, $now->copy()->subDays(2)->toDateString(), '13:30', '16:30', 'completed');
$yesterday = $session($summer, $now->copy()->subDay()->toDateString(), '13:30', '16:30', 'completed');
foreach ($students as $index => $student) {
    Attendance::create(['session_id' => $older->id, 'student_id' => $student->id, 'status' => 'present']);
    if ($index !== 4) {
        Attendance::create(['session_id' => $yesterday->id, 'student_id' => $student->id, 'status' => $index === 2 ? 'absent' : 'present']);
    }
}

// One running right now (kept inside today).
$liveStart = $now->copy()->subHour();
$liveEnd = $now->copy()->addHours(3);
if (! $liveStart->isSameDay($now)) {
    $liveStart = $now->copy()->startOfDay();
}
if (! $liveEnd->isSameDay($now)) {
    $liveEnd = $now->copy()->endOfDay();
}
$live = $session($summer, $today, $liveStart->format('H:i'), $liveEnd->format('H:i'));

// Upcoming: five for the first program, two for the second.
$upcoming = [];
foreach ([1, 2, 3, 4, 5] as $days) {
    $upcoming[] = $session($summer, $now->copy()->addDays($days)->toDateString(), '13:30', '16:30');
}
foreach ([2, 6] as $days) {
    $session($holiday, $now->copy()->addDays($days)->toDateString(), '09:00', '11:30');
}

echo json_encode([
    'user' => $email,
    'club' => $club->id,
    'programs' => [$summer->id, $holiday->id],
    'live_session' => $live->id,
    'live_window' => $live->start_time?->format('H:i').'-'.$live->end_time?->format('H:i'),
    'next_session' => $upcoming[0]->id,
    'yesterday_session' => $yesterday->id,
    'students' => collect($students)->pluck('id')->all(),
    'server_now' => $now->format('Y-m-d H:i'),
], JSON_UNESCAPED_UNICODE)."\n";
