<?php

namespace App\Actions\Program;

use App\Models\Program;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class CreateProgramAction
{
    /**
     * Create the program with its sessions and log it.
     *
     * With `$customSessions` exactly those sessions are created; without, sessions are generated from the days
     * of the week between the start and end dates. An actor limited to some groups of the class must give one of them.
     *
     * @param  array<string, mixed>  $data
     * @param  array<int, array{date: string, start_time?: ?string, end_time?: ?string}>  $customSessions
     *
     * @throws ValidationException
     */
    public function executeWithSessions(array $data, array $customSessions, User $actor): Program
    {
        $actor->ensureGroupAllowed(
            isset($data['club_id']) ? (int) $data['club_id'] : null,
            isset($data['category_id']) ? (int) $data['category_id'] : null,
            ! empty($data['group_id']) ? (int) $data['group_id'] : null
        );

        $program = $this->execute($data);

        if ($customSessions !== []) {
            (new GenerateProgramSessionsAction)->executeWithCustomSessions($program, $customSessions);
        } else {
            (new GenerateProgramSessionsAction)->execute($program);
        }

        activity('program')
            ->performedOn($program)
            ->causedBy($actor)
            ->event('created')
            ->withProperties([
                'program_name' => $program->name,
                'sessions_count' => $program->sessions()->count(),
            ])
            ->log("تم إنشاء البرنامج: {$program->name}");

        return $program;
    }

    public function execute(array $data): Program
    {
        // تحقق من صحة البيانات
        $validator = Validator::make($data, [
            'name' => 'required',
            'subject_id' => 'required|exists:subjects,id',
            'club_id' => 'required|exists:clubs,id',
            'category_id' => 'required|exists:categories,id',
            'group_id' => 'nullable|exists:groups,id',
            'section_id' => 'nullable|exists:sections,id',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'days_of_week' => ['required', 'array', 'min:1'],
        ]);

        if ($validator->fails()) {
            throw new ValidationException($validator);
        }

        // إنشاء البرنامج
        return Program::create([
            'name' => $data['name'],
            'subject_id' => $data['subject_id'],
            'club_id' => $data['club_id'],
            'category_id' => $data['category_id'],
            'group_id' => $data['group_id'] ?? null,
            'section_id' => $data['section_id'] ?? null,
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'],
            'days_of_week' => $data['days_of_week'],
        ]);
    }
}
