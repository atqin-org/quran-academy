<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Payment\RecordPaymentAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ListGroupsRequest;
use App\Models\Category;
use App\Models\Club;
use App\Models\Group as StudentGroup;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Reference data')]
class StudentOptionsController extends Controller
{
    /**
     * Clubs and categories for the student form.
     *
     * Only what the user can access. A club whose `category_ids` is null allows every category.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $access = $user->accessMapForFrontend();

        return response()->json(['data' => [
            /**
             * @var array<int, array{id: int, name: string, category_ids: array<int, int>|null}>
             *
             * @example [{"id":1,"name":"نادي سعد ابن معاذ","category_ids":null}]
             */
            'clubs' => $user->accessibleClubs()->map(fn (Club $club): array => [
                'id' => $club->id,
                'name' => $club->name,
                'category_ids' => $access[$club->id] ?? null,
            ])->values(),
            /**
             * @var array<int, array{id: int, name: string, gender: 'male'|'female'|null}>
             *
             * @example [{"id":2,"name":"أقل من 10 سنوات","gender":"male"}]
             */
            'categories' => $user->accessibleCategories()->map(fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'gender' => $category->gender,
            ])->values(),
            /**
             * Yearly insurance fee in DZD, charged when a student is registered with insurance.
             *
             * @example 300
             */
            'insurance_fee' => RecordPaymentAction::INSURANCE_VALUE,
        ]]);
    }

    /**
     * Groups of a club and category.
     *
     * The active groups (أفواج) a student of this class can join.
     */
    public function groups(ListGroupsRequest $request): JsonResponse
    {
        $clubId = $request->integer('club_id');
        $categoryId = $request->integer('category_id');

        abort_unless($request->user()->canAccess($clubId, $categoryId), 403, 'غير مصرح لك بالوصول إلى هذا الفصل');

        $groups = StudentGroup::query()
            ->where('club_id', $clubId)
            ->where('category_id', $categoryId)
            ->where('is_active', true)
            ->withCount('students')
            ->orderBy('order')
            ->get()
            ->map(fn (StudentGroup $group): array => [
                'id' => $group->id,
                'name' => $group->name,
                'students_count' => (int) $group->students_count,
            ]);

        return response()->json([
            /**
             * @var array<int, array{id: int, name: string, students_count: int}>
             *
             * @example [{"id":4,"name":"أ","students_count":12}]
             */
            'data' => $groups,
        ]);
    }
}
