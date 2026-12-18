<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Payment\RecordPaymentAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ListBalancesRequest;
use App\Http\Requests\Api\V1\StorePaymentRequest;
use App\Http\Resources\V1\PaymentResource;
use App\Http\Resources\V1\StudentListItemResource;
use App\Models\Payment;
use App\Models\Student;
use Carbon\Carbon;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\PathParameter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

#[Group('Payments', 'Subscription and insurance payments, for any student the user can access.', weight: 8)]
class PaymentController extends Controller
{
    /** Credits at or below this are shown as "running out". Display only: no alert or rule depends on it. */
    private const LOW_BALANCE = 2;

    /**
     * Student balances.
     *
     * Active students with the lowest balance first; exempt students come last. `meta.counts` covers every
     * student the user can access, whatever the filters.
     */
    public function balances(ListBalancesRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $balance = $request->validated('balance') ?? 'all';

        $students = $user->constrainQuery(StudentController::progressQuery(Student::query()))
            ->addSelect(['last_payment_at' => Payment::query()
                ->select('created_at')
                ->whereColumn('payments.student_id', 'students.id')
                ->latest()
                ->limit(1)])
            ->when($request->validated('search'), fn (Builder $query, string $search) => $query->searchName($search))
            ->when($balance !== 'all', fn (Builder $query) => $this->scopeBalance($query, $balance))
            ->orderByRaw('CASE WHEN students.subscription = 0 THEN 1 ELSE 0 END')
            ->orderBy('sessions_credit')
            ->orderBy('first_name')
            ->orderBy('students.id')
            ->paginate($request->integer('per_page', 20));

        $count = fn (string $tier): int => $this->scopeBalance($user->constrainQuery(Student::query()), $tier)->count();

        return StudentListItemResource::collection($students)->additional([
            'meta' => [
                'counts' => [
                    /** @example 3 */
                    'out' => $count('out'),
                    /** @example 5 */
                    'low' => $count('low'),
                    /** @example 2 */
                    'payments_today' => Payment::query()
                        ->whereDate('created_at', now()->toDateString())
                        ->whereIn('student_id', $user->constrainQuery(Student::query())->select('students.id'))
                        ->count(),
                ],
            ],
        ]);
    }

    /**
     * A student's payments.
     *
     * The payment history, newest first, with everything the payment form needs.
     */
    #[PathParameter('student', 'Student id.', example: 1)]
    public function index(Request $request, Student $student): JsonResponse
    {
        $this->authorizeStudent($request, $student);

        return response()->json(['data' => $this->account($student)]);
    }

    /**
     * Record a payment.
     *
     * A subscription payment buys `floor(value / monthly_fee)` months from `next_start_at` and adds
     * `months × sessions_per_month` credits. The insurance is a fixed amount, valid until the next October 31,
     * and can only be paid when `insurance.renewal_open` is true. The signed-in user is recorded as the one
     * who took the payment. Returns the updated account.
     */
    #[PathParameter('student', 'Student id.', example: 1)]
    public function store(StorePaymentRequest $request, Student $student, RecordPaymentAction $recordPayment): JsonResponse
    {
        $this->authorizeStudent($request, $student);

        if ($request->validated('type') === 'ins') {
            if (! RecordPaymentAction::insuranceRenewalOpen($student)) {
                throw ValidationException::withMessages(['type' => 'يمكن تجديد التأمين في الشهر الأخير فقط']);
            }

            $details = ['value' => null, 'start_at' => now()->format('Y-m-d H:i:s')];
        } else {
            if ($student->hasInfiniteSessions()) {
                throw ValidationException::withMessages(['type' => 'الطالب معفى من الاشتراك']);
            }

            $value = (float) $request->validated('value');
            $details = ['value' => $value] + RecordPaymentAction::quoteSubscription($student, $value);
        }

        $recordPayment->execute($student, $details + [
            'type' => $request->validated('type'),
            'status' => 'in_time',
            'user_id' => $request->user()->id,
        ]);

        return response()->json(['data' => $this->account($student->refresh())], 201);
    }

    private function authorizeStudent(Request $request, Student $student): void
    {
        abort_unless(
            $request->user()->canAccess($student->club_id, $student->category_id),
            403,
            'غير مصرح لك بالوصول إلى هذا الطالب'
        );
    }

    /**
     * @param  Builder<Student>  $query
     * @return Builder<Student>
     */
    private function scopeBalance(Builder $query, string $tier): Builder
    {
        return match ($tier) {
            'out' => $query->where('subscription', '!=', 0)->where('sessions_credit', '<=', 0),
            'low' => $query->where('subscription', '!=', 0)->whereBetween('sessions_credit', [1, self::LOW_BALANCE]),
            default => $query->where(fn (Builder $q) => $q->where('subscription', 0)->orWhere('sessions_credit', '>', self::LOW_BALANCE)),
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function account(Student $student): array
    {
        $payments = $student->payments()->with('user')->latest()->latest('id')->get();
        $date = fn (mixed $value): ?string => $value ? Carbon::parse($value)->format('Y-m-d') : null;

        return [
            'student' => [
                /** @example 1 */
                'id' => $student->id,
                /** @example يوسف */
                'first_name' => $student->first_name,
                /** @example بلقاسم */
                'last_name' => $student->last_name,
            ],
            /**
             * DZD per month. 0 means exempt.
             *
             * @example 1000
             */
            'monthly_fee' => (float) $student->subscription,
            /**
             * Credits added per paid month, from the category's settings.
             *
             * @example 12
             */
            'sessions_per_month' => RecordPaymentAction::sessionsPerMonth($student),
            'credits' => [
                'unlimited' => $student->hasInfiniteSessions(),
                /** @example 2 */
                'remaining' => $student->hasInfiniteSessions() ? null : (int) $student->sessions_credit,
            ],
            /** @example 2026-12-31 */
            'paid_until' => $date($student->subscription_expire_at),
            /**
             * Where the next subscription payment starts.
             *
             * @example 2026-12-31
             */
            'next_start_at' => RecordPaymentAction::nextStartDate($student)->format('Y-m-d'),
            'insurance' => [
                /** @example 300 */
                'value' => RecordPaymentAction::INSURANCE_VALUE,
                /** @example 2026-10-31 */
                'expires_at' => $date($student->insurance_expire_at),
                /** Whether it can be paid now: none yet, in its last month, or expired. */
                'renewal_open' => RecordPaymentAction::insuranceRenewalOpen($student),
                /**
                 * Valid until this date if paid now.
                 *
                 * @example 2027-10-31
                 */
                'next_expiry' => RecordPaymentAction::insuranceEndDate($student)->format('Y-m-d'),
            ],
            'payments' => PaymentResource::collection($payments),
        ];
    }
}
