<?php

namespace App\Actions\Program;

use App\Models\Program;
use App\Models\User;

class UpdateProgramAction
{
    public function __construct(private GenerateProgramSessionsAction $generateSessions) {}

    /**
     * Update the program, then reconcile its sessions.
     *
     * With `$customSessions` the given sessions are kept, added or updated; without, sessions are generated from
     * the days of the week. Either way a completed session or one with attendance is never removed.
     * An actor limited to some groups of the class must give one of them.
     *
     * @param  array<string, mixed>  $attributes
     * @param  array<int, array{date: string, start_time?: ?string, end_time?: ?string}>  $customSessions
     */
    public function execute(Program $program, array $attributes, array $customSessions, User $actor): Program
    {
        $actor->ensureGroupAllowed(
            (int) ($attributes['club_id'] ?? $program->club_id),
            (int) ($attributes['category_id'] ?? $program->category_id),
            array_key_exists('group_id', $attributes)
                ? ($attributes['group_id'] ? (int) $attributes['group_id'] : null)
                : $program->group_id
        );

        $oldData = $program->toArray();

        $program->update($attributes);

        if ($customSessions !== []) {
            $this->generateSessions->executeWithCustomSessions($program, $customSessions);
        } else {
            $this->generateSessions->execute($program);
        }

        activity('program')
            ->performedOn($program)
            ->causedBy($actor)
            ->event('updated')
            ->withProperties([
                'old' => $oldData,
                'new' => $program->fresh()->toArray(),
            ])
            ->log("تم تحديث البرنامج: {$program->name}");

        return $program;
    }
}
