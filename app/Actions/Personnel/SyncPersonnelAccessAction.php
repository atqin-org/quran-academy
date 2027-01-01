<?php

namespace App\Actions\Personnel;

use App\Models\Group;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SyncPersonnelAccessAction
{
    /**
     * Sync the clubs a personnel can access and, per club, the categories they are restricted to.
     * A club without categories (or with an empty list) grants every category in that club.
     *
     * Groups narrow a category further: the personnel then only reaches those groups of it. A group can
     * only be given inside a category that is itself listed for its club, and a category with none of its
     * groups listed stays open as a whole.
     *
     * @param  array<int, int>  $clubIds
     * @param  array<int|string, array<int, int>>  $clubCategories  club id → category ids
     * @param  array<int, int>  $groupIds
     * @return array{clubs:int, restrictions:int, groups:int}
     */
    public function execute(User $user, array $clubIds, array $clubCategories = [], array $groupIds = []): array
    {
        $clubIds = array_values(array_unique(array_map('intval', $clubIds)));
        $groupIds = array_values(array_unique(array_map('intval', $groupIds)));

        foreach (array_keys($clubCategories) as $clubId) {
            if (! in_array((int) $clubId, $clubIds, true)) {
                throw ValidationException::withMessages([
                    "club_categories.{$clubId}" => 'لا يمكن تحديد أقسام لنادٍ غير مختار',
                ]);
            }
        }

        foreach (Group::withTrashed()->whereIn('id', $groupIds)->get() as $group) {
            $listedCategoryIds = array_map('intval', $clubCategories[$group->club_id] ?? []);

            if (! in_array((int) $group->category_id, $listedCategoryIds, true)) {
                throw ValidationException::withMessages([
                    'groups' => 'لا يمكن تحديد فوج من قسم غير مختار',
                ]);
            }
        }

        return DB::transaction(function () use ($user, $clubIds, $clubCategories, $groupIds) {
            $user->clubs()->sync($clubIds);

            $user->categoryRestrictions()->detach();

            $restrictionCount = 0;
            foreach ($clubCategories as $clubId => $categoryIds) {
                $categoryIds = array_values(array_unique(array_map('intval', $categoryIds ?? [])));
                $user->categoryRestrictions()->attach($categoryIds, ['club_id' => (int) $clubId]);
                $restrictionCount += count($categoryIds);
            }

            $user->groupRestrictions()->sync($groupIds);

            $user->flushAccessMap();

            activity()
                ->performedOn($user)
                ->withProperties(['clubs' => $clubIds, 'club_categories' => $clubCategories, 'groups' => $groupIds])
                ->log('تحديث صلاحيات الوصول');

            return ['clubs' => count($clubIds), 'restrictions' => $restrictionCount, 'groups' => count($groupIds)];
        });
    }
}
