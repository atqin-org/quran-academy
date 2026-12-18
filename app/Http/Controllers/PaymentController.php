<?php

namespace App\Http\Controllers;

use App\Actions\Payment\RecordPaymentAction;
use App\Http\Requests\StorePaymentRequest;
use App\Models\ClubCategorySession;
use App\Models\Payment;
use App\Models\Student;
use Illuminate\Http\Request;
use Inertia\Inertia;

class PaymentController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        //
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StorePaymentRequest $request, RecordPaymentAction $recordPayment)
    {
        // Validation is handled by StorePaymentRequest

        $student = Student::findOrFail($request->student_id);
        abort_unless(auth()->user()->canAccess($student->club_id, $student->category_id), 403);

        $recordPayment->execute($student, [
            'type' => $request->type,
            'value' => $request->value,
            'status' => $request->status,
            'discount' => $request->discount,
            'user_id' => $request->user_id,
            'duration' => $request->input('expect.duration'),
            'start_at' => $request->input('expect.start_at'),
            'end_at' => $request->input('expect.end_at'),
        ]);

        return redirect()->route('students.payment.show', $request->student_id);
    }

    /**
     * Display the specified resource.
     */
    public function show(Student $student)
    {
        abort_unless(auth()->user()->canAccess($student->club_id, $student->category_id), 403);

        $payments = Payment::with('user:id,name,last_name,phone,role,avatar_style,avatar_color,avatar_variant,hashvatar_mode,hashvatar_animated,hashvatar_tones')
            ->where('student_id', $student->id)
            ->latest()
            ->get();

        // Get sessions per month config for this student
        $sessionsPerMonth = ClubCategorySession::getSessionsPerMonth(
            $student->club_id,
            $student->category_id
        );

        return Inertia::render(
            'Dashboard/Students/Payment',
            [
                'student' => $student->load('father', 'mother', 'club', 'category'),
                'payments' => $payments,
                'sessionsPerMonth' => $sessionsPerMonth,
            ]
        );
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Payment $payment)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Payment $payment)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Payment $payment)
    {
        //
    }
}
