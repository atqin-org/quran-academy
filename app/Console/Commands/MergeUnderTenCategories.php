<?php

namespace App\Console\Commands;

use App\Actions\Category\MergeUnderTenCategoriesAction;
use App\Services\Notifications\NotificationSyncService;
use Illuminate\Console\Command;

class MergeUnderTenCategories extends Command
{
    protected $signature = 'categories:merge-under-ten
        {--dry-run : Show what would change, club by club, without changing anything}
        {--force : Apply without asking for confirmation}';

    protected $description = 'Merge the boys\' and the girls\' «أقل من 10 سنوات» categories into one, keeping each side as groups. Take a backup first.';

    public function handle(MergeUnderTenCategoriesAction $merge, NotificationSyncService $notifications): int
    {
        $preview = $merge->execute(dryRun: true);

        if (! $preview['merged']) {
            $this->info($preview['message']);

            return self::SUCCESS;
        }

        $this->report($preview);

        if ($this->option('dry-run')) {
            $this->warn('Dry run: nothing was changed.');

            return self::SUCCESS;
        }

        if (! $this->option('force') && ! $this->confirm('Apply these changes? Take a database backup first. This cannot be undone automatically.')) {
            $this->warn('Cancelled: nothing was changed.');

            return self::SUCCESS;
        }

        $result = $merge->execute();
        $notifications->all();

        $this->info('Done. '.$result['message']);

        return self::SUCCESS;
    }

    /**
     * @param  array{message: string, clubs: array<int, array{club: string, lines: array<int, string>}>, staff_access: int}  $report
     */
    private function report(array $report): void
    {
        foreach ($report['clubs'] as $club) {
            $this->line('');
            $this->info($club['club']);

            foreach ($club['lines'] === [] ? ['nothing to move'] : $club['lines'] as $line) {
                $this->line('  '.$line);
            }
        }

        $this->line('');
        $this->line("Staff access rows moved to the merged category: {$report['staff_access']}");
        $this->line($report['message']);
        $this->line('');
    }
}
