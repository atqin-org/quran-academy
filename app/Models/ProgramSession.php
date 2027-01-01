<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class ProgramSession extends Model
{
    use HasFactory;

    protected $fillable = ['program_id', 'session_date', 'start_time', 'end_time', 'status', 'is_optional'];

    protected $casts = [
        'session_date' => 'date:Y-m-d',
        'start_time' => 'datetime:H:i',
        'end_time' => 'datetime:H:i',
        'is_optional' => 'boolean',
    ];

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class, 'session_id');
    }

    /**
     * Students expected in this session: active students matching the program's
     * club + category (+ group when the program targets one), plus anyone who
     * already has an attendance row here (kept for history even if they left,
     * moved or were deleted).
     *
     * For a viewer limited to some groups of the class, only their students: the ones in those groups now, and
     * the ones whose attendance here was recorded while in one of them.
     *
     * @return Builder<Student>
     */
    public function rosterQuery(?User $viewer = null): Builder
    {
        $program = $this->program;
        $studentsWithAttendance = $this->attendances()->pluck('student_id')->all();
        $viewerGroupIds = $viewer?->allowedGroupIds($program->club_id, $program->category_id);

        return Student::withTrashed()
            ->when($viewerGroupIds !== null, fn (Builder $query) => $query->where(
                fn (Builder $own) => $own
                    ->whereIn('group_id', $viewerGroupIds)
                    ->orWhereIn('id', $this->attendances()->whereIn('group_id', $viewerGroupIds)->select('student_id'))
            ))
            ->where(function (Builder $query) use ($program, $studentsWithAttendance) {
                $query->where(function (Builder $q) use ($program) {
                    $q->whereNull('deleted_at')
                        ->where('club_id', $program->club_id)
                        ->where('category_id', $program->category_id);

                    if ($program->group_id) {
                        $q->where('group_id', $program->group_id);
                    }
                });

                if ($studentsWithAttendance !== []) {
                    $query->orWhereIn('id', $studentsWithAttendance);
                }
            });
    }

    /**
     * The roster with everything an attendance sheet shows: this session's
     * attendance and repetitions, the (possibly deleted) group, and the count
     * of distinct hizbs the student has ever been tested on.
     *
     * @return Builder<Student>
     */
    public function sheetQuery(?User $viewer = null): Builder
    {
        return $this->rosterQuery($viewer)
            ->with([
                'group' => fn ($query) => $query->withTrashed(),
                'attendances' => fn ($query) => $query->where('session_id', $this->id),
                'repetitions' => fn ($query) => $query->where('session_id', $this->id)->with(['hizb', 'thumns.thoman']),
            ])
            ->withCount([
                'repetitions as tested_hizbs_count' => fn ($query) => $query->select(DB::raw('count(distinct hizb_id)')),
            ])
            ->orderBy('first_name');
    }

    public function hasOnRoster(Student $student, ?User $viewer = null): bool
    {
        return $this->rosterQuery($viewer)->whereKey($student->getKey())->exists();
    }

    /**
     * Mark a scheduled session as completed once attendance has been recorded.
     * Canceled sessions are left alone.
     */
    public function markCompleted(): void
    {
        if ($this->status === 'scheduled' || $this->status === null) {
            $this->update(['status' => 'completed']);
        }
    }
}
