<?php

use App\Models\Attendance;
use App\Models\Category;
use App\Models\Club;
use App\Models\Hizb;
use App\Models\Program;
use App\Models\ProgramSession;
use App\Models\Repetition;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\AhzabAthmanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->club = Club::factory()->create();
    $this->category = Category::factory()->create();
    $this->blockedCategory = Category::factory()->create();

    $this->teacher = User::factory()->create(['role' => 'teacher']);
    $this->teacher->clubs()->attach($this->club);
    $this->teacher->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);

    $this->student = Student::factory()->create([
        'club_id' => $this->club->id,
        'category_id' => $this->category->id,
        'memorization_direction' => 'ascending',
        'last_hizb_ascending' => 12,
        'last_hizb_descending' => null,
        'subscription' => 100,
        'sessions_credit' => 7,
    ]);
});

it('returns progress, attendance ratio and recent activity', function () {
    $this->seed(AhzabAthmanSeeder::class);
    $program = Program::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->category->id]);

    foreach (['present', 'late_excused', 'absent', 'excused', 'kicked'] as $index => $status) {
        $session = ProgramSession::factory()->create(['program_id' => $program->id, 'session_date' => now()->subDays(10 - $index)]);
        Attendance::factory()->create([
            'session_id' => $session->id,
            'student_id' => $this->student->id,
            'status' => $status,
            'hizb_id' => $status === 'present' ? Hizb::where('number', 12)->value('id') : null,
        ]);
    }
    Repetition::factory()->count(2)->create([
        'session_id' => $session->id,
        'student_id' => $this->student->id,
        'hizb_id' => Hizb::where('number', 3)->value('id'),
        'tester_user_id' => $this->teacher->id,
    ]);

    Sanctum::actingAs($this->teacher);

    $this->getJson("/api/v1/students/{$this->student->id}")
        ->assertOk()
        ->assertJsonPath('data.id', $this->student->id)
        ->assertJsonPath('data.club.id', $this->club->id)
        ->assertJsonPath('data.memorization.total_hizbs', 12)
        ->assertJsonPath('data.memorization.percentage', 20)
        ->assertJsonPath('data.repetition.tested_hizbs', 1)
        ->assertJsonPath('data.attendance.attended', 2)
        ->assertJsonPath('data.attendance.total', 4)
        ->assertJsonPath('data.attendance.percentage', 50)
        ->assertJsonPath('data.credits.remaining', 7)
        ->assertJsonCount(3, 'data.recent_activities');
});

it('returns a null attendance percentage when nothing is recorded', function () {
    Sanctum::actingAs($this->teacher);

    $this->getJson("/api/v1/students/{$this->student->id}")
        ->assertOk()
        ->assertJsonPath('data.attendance.total', 0)
        ->assertJsonPath('data.attendance.percentage', null)
        ->assertJsonPath('data.recent_activities', []);
});

it('forbids a student of a blocked category', function () {
    $blocked = Student::factory()->create(['club_id' => $this->club->id, 'category_id' => $this->blockedCategory->id]);
    Sanctum::actingAs($this->teacher);

    $this->getJson("/api/v1/students/{$blocked->id}")->assertForbidden();
});

it('still shows an archived student', function () {
    $this->student->delete();
    Sanctum::actingAs($this->teacher);

    $this->getJson("/api/v1/students/{$this->student->id}")
        ->assertOk()
        ->assertJsonPath('data.is_deleted', true);
});
