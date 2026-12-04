<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Attendance extends Model
{
    use HasFactory;

    /**
     * Statuses counted as "attended" in attendance ratios.
     */
    public const ATTENDED_STATUSES = ['present', 'late_excused'];

    /**
     * Statuses left out of the attendance ratio's denominator.
     */
    public const EXCLUDED_FROM_RATIO_STATUSES = ['excused'];

    protected $fillable = ['session_id', 'student_id', 'group_id', 'status', 'hizb_id', 'thoman_id', 'excusedReason', 'memorization_rating', 'memorization_remark'];

    public function session()
    {
        return $this->belongsTo(ProgramSession::class, 'session_id');
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    public function hizb()
    {
        return $this->belongsTo(Hizb::class, 'hizb_id');
    }

    public function thoman()
    {
        return $this->belongsTo(Thoman::class, 'thoman_id');
    }

    public function group()
    {
        return $this->belongsTo(Group::class);
    }
}
