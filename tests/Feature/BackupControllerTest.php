<?php

use App\Jobs\ProcessDbBackup;
use App\Jobs\ProcessDbRestore;
use App\Models\BackupSetting;
use App\Models\DatabaseBackup;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->admin = User::factory()->create(['role' => 'admin']);
});

it('backup runs ProcessDbBackup at once for admin', function () {
    Bus::fake();

    $this->actingAs($this->admin)
        ->postJson(route('backup.create'))
        ->assertSuccessful()
        ->assertJson(['success' => true]);

    Bus::assertDispatchedSync(ProcessDbBackup::class);
});

/**
 * A folder of its own in the system's temporary directory, holding a real SQLite file to back up
 * (the tests' own database lives in memory). Every test file stays inside it.
 *
 * @return array{directory: string, database: string}
 */
function sqliteFileWithOneStudent(): array
{
    $directory = sys_get_temp_dir().DIRECTORY_SEPARATOR.'athar-backup-test-'.bin2hex(random_bytes(6));
    mkdir($directory);
    $database = $directory.DIRECTORY_SEPARATOR.'database.sqlite';

    $pdo = new PDO('sqlite:'.$database);
    $pdo->exec('CREATE TABLE students (id INTEGER PRIMARY KEY, first_name TEXT)');
    $pdo->exec("INSERT INTO students (first_name) VALUES ('إلياس')");

    return ['directory' => $directory, 'database' => $database];
}

function firstStudentIn(string $database): string
{
    return (new PDO('sqlite:'.$database))->query('SELECT first_name FROM students')->fetchColumn();
}

it('backs a sqlite database up without any program on the server', function () {
    Storage::fake('local');
    ['directory' => $directory, 'database' => $database] = sqliteFileWithOneStudent();
    config(['database.connections.sqlite.database' => $database, 'backup.backup.temporary_directory' => $directory]);

    $this->actingAs($this->admin)
        ->postJson(route('backup.create'))
        ->assertSuccessful()
        ->assertJson(['success' => true, 'message' => 'تم إنشاء النسخة الاحتياطية بنجاح']);

    $backup = DatabaseBackup::sole();

    expect($backup->path)->toMatch('/^\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-manual\.zip$/')
        ->and($backup->user_id)->toBe($this->admin->id)
        ->and($backup->is_scheduled)->toBeFalse()
        ->and($backup->size)->toBeGreaterThan(0)
        ->and($backup->fileExists())->toBeTrue();

    $zip = new ZipArchive;
    $zip->open(Storage::disk('local')->path('backup/'.$backup->path));
    file_put_contents($directory.DIRECTORY_SEPARATOR.'from-zip.sqlite', $zip->getFromName('db-dumps/database.sqlite'));
    $zip->close();

    expect(firstStudentIn($directory.DIRECTORY_SEPARATOR.'from-zip.sqlite'))->toBe('إلياس')
        ->and(glob($directory.DIRECTORY_SEPARATOR.'database-*.sqlite'))->toBe([]);
});

it('says why when the backup cannot be made, and records nothing', function () {
    Storage::fake('local');
    config(['database.connections.sqlite.database' => sys_get_temp_dir().'/athar-missing-database.sqlite']);

    $response = $this->actingAs($this->admin)
        ->postJson(route('backup.create'))
        ->assertServerError()
        ->assertJson(['success' => false]);

    expect($response->json('message'))->toContain('فشل النسخ الاحتياطي')->toContain('athar-missing-database.sqlite')
        ->and(DatabaseBackup::count())->toBe(0)
        ->and(Storage::disk('local')->files('backup'))->toBe([]);
});

it('never reports an older backup file as the new one', function () {
    Storage::fake('local');
    Storage::disk('local')->put('backup/2025-12-11-21-12-28-manual.zip', 'old');
    config(['database.connections.sqlite.database' => sys_get_temp_dir().'/athar-missing-database.sqlite']);

    $this->actingAs($this->admin)->postJson(route('backup.create'))->assertServerError();

    expect(DatabaseBackup::count())->toBe(0);
});

it('restores a sqlite backup by putting its database file back', function () {
    ['directory' => $directory, 'database' => $live] = sqliteFileWithOneStudent();
    mkdir($directory.DIRECTORY_SEPARATOR.'extracted'.DIRECTORY_SEPARATOR.'db-dumps', 0777, true);
    $dump = $directory.DIRECTORY_SEPARATOR.'extracted'.DIRECTORY_SEPARATOR.'db-dumps'.DIRECTORY_SEPARATOR.'database.sqlite';
    copy($live, $dump);
    (new PDO('sqlite:'.$live))->exec("UPDATE students SET first_name = 'تغيّر'");

    $job = new ProcessDbRestore(1, $this->admin->id);
    $find = new ReflectionMethod($job, 'findSqlFile');
    $restore = new ReflectionMethod($job, 'restoreSqlite');

    $found = $find->invoke($job, $directory.DIRECTORY_SEPARATOR.'extracted');
    expect(str_replace('\\', '/', $found))->toEndWith('db-dumps/database.sqlite');

    $restore->invoke($job, $found, ['database' => $live]);

    expect(firstStudentIn($live))->toBe('إلياس');
});

it('accepts the download link of a backup, whatever its kind', function (string $filename) {
    DatabaseBackup::create(['user_id' => $this->admin->id, 'path' => $filename, 'size' => 10, 'type' => 'manual', 'is_scheduled' => false]);

    // The route and the controller are reached: the answer is about the file, which is not on disk here.
    $this->actingAs($this->admin)
        ->getJson('/backup/download/'.$filename)
        ->assertNotFound()
        ->assertJson(['success' => false, 'message' => 'ملف النسخة الاحتياطية غير موجود']);
})->with([
    'manual' => '1999-01-01-00-00-00-manual.zip',
    'scheduled' => '1999-01-01-00-00-00-scheduled.zip',
    'older, without a kind' => '1999-01-01-00-00-00.zip',
]);

it('refuses a download link that is not a backup name', function () {
    $this->actingAs($this->admin)->get('/backup/download/..%2F..%2F.env')->assertNotFound();
    $this->actingAs($this->admin)->get('/backup/download/1999-01-01-00-00-00-other.zip')->assertNotFound();
});

it('index returns backups ordered by created_at desc', function () {
    $older = DatabaseBackup::create([
        'user_id' => $this->admin->id,
        'path' => '2026-01-01-00-00-00.zip',
        'size' => 1024,
        'type' => 'manual',
        'is_scheduled' => false,
    ]);
    $older->forceFill(['created_at' => now()->subDay()])->saveQuietly();

    $newer = DatabaseBackup::create([
        'user_id' => $this->admin->id,
        'path' => '2026-05-01-00-00-00.zip',
        'size' => 2048,
        'type' => 'manual',
        'is_scheduled' => false,
    ]);
    $newer->forceFill(['created_at' => now()])->saveQuietly();

    $response = $this->actingAs($this->admin)
        ->getJson(route('backup.index'));

    $response->assertSuccessful();
    $payload = $response->json();
    expect($payload)->toHaveCount(2);
    expect($payload[0]['id'])->toBe($newer->id);
    expect($payload[1]['id'])->toBe($older->id);
});

it('destroy validates that id exists', function () {
    $this->actingAs($this->admin)
        ->deleteJson(route('backup.destroy'), ['id' => 999999])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('id');
});

it('destroy deletes the file and database row', function () {
    Storage::fake('local');
    $backup = DatabaseBackup::create([
        'user_id' => $this->admin->id,
        'path' => '2026-05-10-12-00-00.zip',
        'size' => 1024,
        'type' => 'manual',
        'is_scheduled' => false,
    ]);
    Storage::disk('local')->put('backup/'.$backup->path, 'fake-content');

    $this->actingAs($this->admin)
        ->deleteJson(route('backup.destroy'), ['id' => $backup->id])
        ->assertSuccessful()
        ->assertJson(['success' => true]);

    Storage::disk('local')->assertMissing('backup/'.$backup->path);
    expect(DatabaseBackup::find($backup->id))->toBeNull();
});

it('restore returns 404 when the backup file is missing', function () {
    Storage::fake('local');
    Bus::fake();
    $backup = DatabaseBackup::create([
        'user_id' => $this->admin->id,
        'path' => '2026-05-10-12-00-00.zip',
        'size' => 1024,
        'type' => 'manual',
        'is_scheduled' => false,
    ]);

    $this->actingAs($this->admin)
        ->postJson(route('backup.restore'), ['id' => $backup->id])
        ->assertNotFound()
        ->assertJson(['success' => false]);

    Bus::assertNotDispatched(ProcessDbRestore::class);
});

it('restore dispatches ProcessDbRestore when the file exists', function () {
    Storage::fake('local');
    Bus::fake();
    $backup = DatabaseBackup::create([
        'user_id' => $this->admin->id,
        'path' => '2026-05-10-12-00-00.zip',
        'size' => 1024,
        'type' => 'manual',
        'is_scheduled' => false,
    ]);
    Storage::disk('local')->put('backup/'.$backup->path, 'fake-content');

    $this->actingAs($this->admin)
        ->postJson(route('backup.restore'), ['id' => $backup->id])
        ->assertSuccessful()
        ->assertJson(['success' => true]);

    Bus::assertDispatched(ProcessDbRestore::class);
});

it('getSettings returns the eight default keys', function () {
    $response = $this->actingAs($this->admin)
        ->getJson(route('backup.settings'));

    $response->assertSuccessful();
    $response->assertJsonStructure([
        'schedule_enabled',
        'schedule_frequency',
        'schedule_minute',
        'schedule_hour',
        'schedule_day_of_week',
        'schedule_day_of_month',
        'max_backups',
        'retention_days',
    ]);
    expect($response->json('schedule_frequency'))->toBe('daily');
    expect($response->json('max_backups'))->toBe(10);
});

it('updateSettings validates and persists all keys', function () {
    $payload = [
        'schedule_enabled' => true,
        'schedule_frequency' => 'weekly',
        'schedule_minute' => 30,
        'schedule_hour' => 4,
        'schedule_day_of_week' => 3,
        'schedule_day_of_month' => 15,
        'max_backups' => 25,
        'retention_days' => 60,
    ];

    $this->actingAs($this->admin)
        ->putJson(route('backup.settings.update'), $payload)
        ->assertSuccessful()
        ->assertJson(['success' => true]);

    foreach ($payload as $key => $value) {
        expect(BackupSetting::get($key))->toBe($value);
    }
});

it('updateSettings rejects an invalid frequency', function () {
    $this->actingAs($this->admin)
        ->putJson(route('backup.settings.update'), [
            'schedule_enabled' => true,
            'schedule_frequency' => 'yearly',
            'schedule_minute' => 0,
            'schedule_hour' => 2,
            'schedule_day_of_week' => 0,
            'schedule_day_of_month' => 1,
            'max_backups' => 10,
            'retention_days' => 14,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('schedule_frequency');
});

it('blocks non-admin users from backup routes', function (string $method, string $routeName, array $params, array $body) {
    $teacher = User::factory()->create(['role' => 'teacher']);

    $this->actingAs($teacher)
        ->json($method, route($routeName, $params), $body)
        ->assertForbidden();
})->with([
    'index' => ['GET', 'backup.index', [], []],
    'create' => ['POST', 'backup.create', [], []],
    'destroy' => ['DELETE', 'backup.destroy', [], ['id' => 1]],
    'restore' => ['POST', 'backup.restore', [], ['id' => 1]],
    'settings.get' => ['GET', 'backup.settings', [], []],
    'settings.update' => ['PUT', 'backup.settings.update', [], []],
]);
