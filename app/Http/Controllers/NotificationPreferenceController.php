<?php

namespace App\Http\Controllers;

use App\Models\NotificationPreference;
use App\Notifications\Registry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NotificationPreferenceController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'preferences' => 'required|array',
            'preferences.*.type' => ['required', 'string', Rule::in(Registry::types())],
            'preferences.*.in_app' => 'required|boolean',
            'preferences.*.email' => 'required|boolean',
            'preferences.*.push' => 'sometimes|boolean',
        ]);

        foreach ($validated['preferences'] as $row) {
            $preference = NotificationPreference::firstOrNew([
                'user_id' => $request->user()->id,
                'type' => $row['type'],
            ]);

            // Phone notifications are on unless the user turned them off, here or in the mobile app.
            if (array_key_exists('push', $row)) {
                $preference->push = (bool) $row['push'];
            } elseif (! $preference->exists) {
                $preference->push = true;
            }

            $preference->fill([
                'in_app' => $row['in_app'],
                'email' => $row['email'],
            ])->save();
        }

        return redirect()->back()->with('success', 'تم حفظ إعدادات التنبيهات');
    }
}
