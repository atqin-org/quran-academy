<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Club;
use App\Models\ClubCategorySession;
use App\Models\Group;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class ClubCategorySessionController extends Controller
{
    /**
     * Check if user has access to this club
     */
    private function authorizeClubAccess(Club $club): void
    {
        $user = Auth::user();
        $accessibleClubIds = $user->accessibleClubs()->pluck('id')->toArray();

        if (! in_array($club->id, $accessibleClubIds)) {
            abort(403, 'غير مصرح لك بالوصول إلى إعدادات هذا النادي');
        }
    }

    /**
     * Show configuration page for a club's category sessions
     */
    public function edit(Club $club)
    {
        $this->authorizeClubAccess($club);

        // The settings belong to the class as a whole, so a class the user only has some groups of is left out.
        $categories = Auth::user()->accessibleCategories($club->id)
            ->filter(fn ($category) => Auth::user()->canManageClass($club->id, $category->id))
            ->values();
        $configs = ClubCategorySession::where('club_id', $club->id)
            ->get()
            ->keyBy('category_id');

        $categoryIdsWithGroups = Group::where('club_id', $club->id)
            ->where('is_active', true)
            ->distinct()
            ->pluck('category_id')
            ->all();

        // Build config data with defaults
        $categoryConfigs = $categories->map(function ($category) use ($configs, $categoryIdsWithGroups) {
            $config = $configs->get($category->id);

            return [
                'category_id' => $category->id,
                'category_name' => $category->name,
                'category_gender' => $category->gender,
                'sessions_per_month' => $config?->sessions_per_month ?? 12,
                'capacity' => $config?->capacity,
                'has_groups' => in_array($category->id, $categoryIdsWithGroups, true),
                'has_config' => $config !== null,
            ];
        });

        return Inertia::render('Dashboard/Clubs/SessionConfig', [
            'club' => $club,
            'categoryConfigs' => $categoryConfigs,
        ]);
    }

    /**
     * Update configurations for a club
     */
    public function update(Request $request, Club $club)
    {
        $this->authorizeClubAccess($club);

        $validated = $request->validate([
            'configs' => 'required|array',
            'configs.*.category_id' => 'required|exists:categories,id',
            'configs.*.sessions_per_month' => 'required|integer|min:1|max:31',
            'configs.*.capacity' => 'nullable|integer|min:1',
        ]);

        foreach ($validated['configs'] as $config) {
            if (! Auth::user()->canManageClass($club->id, (int) $config['category_id'])) {
                abort(403, 'غير مصرح لك بتعديل إعدادات هذا القسم');
            }
        }

        foreach ($validated['configs'] as $config) {
            ClubCategorySession::updateOrCreate(
                [
                    'club_id' => $club->id,
                    'category_id' => $config['category_id'],
                ],
                [
                    'sessions_per_month' => $config['sessions_per_month'],
                    'capacity' => $config['capacity'] ?? null,
                ]
            );
        }

        activity('club_config')
            ->performedOn($club)
            ->causedBy(auth()->user())
            ->withProperties(['configs' => $validated['configs']])
            ->log('تم تحديث إعدادات الحصص للنادي');

        return redirect()->back()->with('success', 'تم حفظ الإعدادات بنجاح');
    }
}
