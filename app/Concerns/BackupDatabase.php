<?php

namespace App\Concerns;

use App\Models\DatabaseBackup;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use ZipArchive;

trait BackupDatabase
{
    /**
     * Back the database up into a zip in the backups folder and record it.
     *
     * A SQLite database is snapshotted by PHP itself, so it needs no program on the server. Other databases
     * go through spatie/laravel-backup, which runs the database's own dump program (`mysqldump`).
     *
     * @param  int  $user_id  The user who asked for the backup
     * @param  bool  $isScheduled  Whether the scheduler asked for it
     *
     * @throws \RuntimeException with the reason, when no backup could be made
     */
    protected function performBackup(int $user_id, bool $isScheduled = false): ?string
    {
        $backupDir = config('backup.backup.name', 'backup');
        $diskName = config('backup.backup.destination.disks')[0] ?? 'local';
        $disk = Storage::disk($diskName);
        $type = $isScheduled ? 'scheduled' : 'manual';

        try {
            $originalFilename = config('database.default') === 'sqlite'
                ? $this->backupSqliteFile($disk, $backupDir)
                : $this->backupWithDumpProgram($disk, $backupDir);

            $newFilename = $this->renameBackupWithType($diskName, $backupDir, $originalFilename, $type);

            DatabaseBackup::updateOrCreate(['path' => $newFilename], [
                'user_id' => $user_id,
                'size' => $disk->size("{$backupDir}/{$newFilename}"),
                'type' => $type,
                'is_scheduled' => $isScheduled,
            ]);

            return $newFilename;
        } catch (\Throwable $e) {
            Log::error("Backup process failed for user {$user_id}: ".$e->getMessage());

            throw $e;
        }
    }

    /**
     * Snapshot the SQLite file and zip it as `db-dumps/database.sqlite`, the layout the restore reads.
     */
    private function backupSqliteFile(Filesystem $disk, string $backupDir): string
    {
        $database = (string) config('database.connections.sqlite.database');

        if ($database === '' || $database === ':memory:' || ! is_file($database)) {
            throw new \RuntimeException('ملف قاعدة البيانات غير موجود: '.$database);
        }

        $temporaryDirectory = config('backup.backup.temporary_directory') ?: storage_path('app/backup-temp');
        File::ensureDirectoryExists($temporaryDirectory);
        $snapshot = $temporaryDirectory.DIRECTORY_SEPARATOR.'database-'.uniqid().'.sqlite';

        try {
            $this->snapshotSqlite($database, $snapshot);

            $filename = now()->format('Y-m-d-H-i-s').'.zip';
            $disk->makeDirectory($backupDir);

            $zip = new ZipArchive;
            if ($zip->open($disk->path("{$backupDir}/{$filename}"), ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new \RuntimeException('تعذّر إنشاء ملف النسخة الاحتياطية في مجلد التخزين');
            }

            $zip->addFile($snapshot, 'db-dumps/database.sqlite');

            if ($password = config('backup.backup.password')) {
                $zip->setPassword($password);
                $zip->setEncryptionName('db-dumps/database.sqlite', ZipArchive::EM_AES_256);
            }

            if (! $zip->close() || ! $disk->exists("{$backupDir}/{$filename}")) {
                throw new \RuntimeException('تعذّر حفظ ملف النسخة الاحتياطية. تحقّق من صلاحيات مجلد التخزين والمساحة المتاحة.');
            }

            return $filename;
        } finally {
            File::delete($snapshot);
        }
    }

    /**
     * A consistent copy of the database even while it is in use. Falls back to a plain copy of the file
     * where the SQLite version cannot do it.
     */
    private function snapshotSqlite(string $database, string $snapshot): void
    {
        try {
            $pdo = new \PDO('sqlite:'.$database);
            $pdo->setAttribute(\PDO::ATTR_ERRMODE, \PDO::ERRMODE_EXCEPTION);
            $pdo->exec('VACUUM INTO '.$pdo->quote($snapshot));
        } catch (\Throwable $e) {
            File::delete($snapshot);

            if (! copy($database, $snapshot)) {
                throw new \RuntimeException('تعذّر نسخ ملف قاعدة البيانات: '.$e->getMessage());
            }
        }
    }

    /**
     * Run spatie's backup and return the zip it made in this run.
     */
    private function backupWithDumpProgram(Filesystem $disk, string $backupDir): string
    {
        $zips = fn (): array => array_values(array_filter(
            $disk->files($backupDir),
            fn (string $file): bool => str_ends_with($file, '.zip')
        ));
        $before = $zips();

        $exitCode = Artisan::call('backup:run', ['--only-db' => true, '--disable-notifications' => true]);

        if ($exitCode !== 0) {
            throw new \RuntimeException($this->backupFailureReason(Artisan::output()));
        }

        // Only a file from this run counts: an older backup must never be reported as the new one.
        $created = array_values(array_diff($zips(), $before));

        if ($created === []) {
            throw new \RuntimeException('لم يُنشأ أي ملف نسخة احتياطية');
        }

        return basename(collect($created)->sortByDesc(fn (string $file) => $disk->lastModified($file))->first());
    }

    /**
     * What spatie printed when the backup failed, cut down to the cause.
     */
    private function backupFailureReason(string $output): string
    {
        $output = trim(preg_replace('/\e\[[0-9;]*m/', '', $output));

        if (stripos($output, 'proc_open') !== false) {
            return 'الاستضافة تمنع PHP من تشغيل برنامج النسخ (proc_open معطّلة). اطلب تفعيلها من مزوّد الاستضافة.';
        }

        if (preg_match('/mysqldump.*(not found|not recognized|No such file)/is', $output)) {
            return 'برنامج mysqldump غير موجود على السيرفر. ضع مساره في MYSQL_DUMP_PATH داخل ملف .env (مثال: /usr/bin).';
        }

        $reason = preg_match('/Backup failed because:?\s*(.+)/s', $output, $matches) ? $matches[1] : $output;
        $lines = array_values(array_filter(array_map('trim', preg_split('/\R/', $reason)), fn (string $line): bool => $line !== '' && ! preg_match('/^(=+|#\d+ .*|Exitcode|Output|Error Output|<no output>)$/', $line)));
        $summary = implode(' ', array_unique([$lines[0] ?? 'سبب غير معروف', end($lines) ?: '']));

        return mb_substr(trim($summary), 0, 400);
    }

    /**
     * Rename backup file to include type suffix.
     * Changes: 2024-12-01-16-30-00.zip -> 2024-12-01-16-30-00-manual.zip
     */
    protected function renameBackupWithType(string $diskName, string $backupDir, string $originalFilename, string $type): string
    {
        // Check if file already has a type suffix
        if (preg_match('/-(manual|scheduled)\.zip$/', $originalFilename)) {
            return $originalFilename;
        }

        // Create new filename with type
        $newFilename = preg_replace('/\.zip$/', "-{$type}.zip", $originalFilename);

        // Rename the file
        $oldPath = "{$backupDir}/{$originalFilename}";
        $newPath = "{$backupDir}/{$newFilename}";

        if (Storage::disk($diskName)->exists($oldPath)) {
            Storage::disk($diskName)->move($oldPath, $newPath);
            Log::info("Renamed backup: {$originalFilename} -> {$newFilename}");
        }

        return $newFilename;
    }
}
