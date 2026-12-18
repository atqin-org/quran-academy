<?php

namespace App\Actions\Payment;

use App\Models\ClubCategorySession;
use App\Models\Payment;
use App\Models\Student;
use Carbon\Carbon;

class RecordPaymentAction
{
    /** The yearly insurance is a fixed amount. */
    /**
     * Yearly insurance fee in DZD, charged from now on. Payments already recorded keep the value they were saved with.
     */
    public const INSURANCE_VALUE = 300;

    /**
     * Record a payment and apply it to the student: a subscription extends the paid period and adds
     * session credits (months × the category's sessions per month); insurance sets its expiry date.
     *
     * @param  array{type: string, value: float|int|string|null, status: string, discount?: float|int|string|null, user_id: int|string, duration?: int|string, start_at: string, end_at?: string}  $data
     *                                                                                                                                                                                                    `duration` (months) and `end_at` are only read for a subscription.
     */
    public function execute(Student $student, array $data): Payment
    {
        $isInsurance = $data['type'] === 'ins';
        $endAt = $isInsurance ? self::insuranceEndDate($student)->format('Y-m-d H:i:s') : $data['end_at'];

        $payment = new Payment([
            'type' => $data['type'],
            'value' => $isInsurance ? self::INSURANCE_VALUE : $data['value'],
            'status' => $data['status'],
            'discount' => $data['discount'] ?? null,
            'start_at' => $data['start_at'],
            'end_at' => $endAt,
            'user_id' => $data['user_id'],
            'student_id' => $student->id,
        ]);
        $payment->save();

        if ($isInsurance) {
            $student->insurance_expire_at = $endAt;
        } else {
            $student->subscription_expire_at = $endAt;
            $student->addCredit((int) $data['duration'] * self::sessionsPerMonth($student));
        }
        $student->save();

        return $payment;
    }

    /**
     * What a subscription payment of this value buys, as the web payment form computes it.
     *
     * @return array{duration: int, sessions: int, start_at: string, end_at: string}
     */
    public static function quoteSubscription(Student $student, float $value): array
    {
        $duration = $student->hasInfiniteSessions() ? 0 : (int) floor($value / $student->subscription);
        $startAt = self::nextStartDate($student);

        return [
            'duration' => $duration,
            'sessions' => $duration * self::sessionsPerMonth($student),
            'start_at' => $startAt->format('Y-m-d H:i:s'),
            'end_at' => $startAt->copy()->addMonths($duration)->format('Y-m-d H:i:s'),
        ];
    }

    /**
     * A new period starts where the latest payment ended, or now for a first payment.
     */
    public static function nextStartDate(Student $student): Carbon
    {
        $latestEnd = $student->payments()->latest()->value('end_at');

        return $latestEnd ? Carbon::parse($latestEnd) : Carbon::now();
    }

    public static function sessionsPerMonth(Student $student): int
    {
        return ClubCategorySession::getSessionsPerMonth($student->club_id, $student->category_id);
    }

    /**
     * Insurance can be paid when there is none, in its last month, or after it has expired.
     */
    public static function insuranceRenewalOpen(Student $student): bool
    {
        if (! $student->insurance_expire_at) {
            return true;
        }

        $expiry = Carbon::parse($student->insurance_expire_at);

        return Carbon::now()->startOfMonth()->greaterThanOrEqualTo($expiry->copy()->startOfMonth());
    }

    /**
     * The next October 31. Paying in the last month of a running insurance extends it from its expiry date.
     */
    public static function insuranceEndDate(Student $student): Carbon
    {
        $now = Carbon::now();
        $baseDate = $now;

        if ($student->insurance_expire_at) {
            $expiry = Carbon::parse($student->insurance_expire_at);

            if ($now->year === $expiry->year && $now->month === $expiry->month && $now->lte($expiry)) {
                $baseDate = $expiry;
            }
        }

        $nextOctober31 = Carbon::create($baseDate->year, 10, 31, 0, 0, 0);

        // On or after October 31 (e.g. renewing a policy that expires today), move to next year's.
        if ($baseDate->greaterThanOrEqualTo($nextOctober31)) {
            $nextOctober31->addYear();
        }

        return $nextOctober31;
    }
}
