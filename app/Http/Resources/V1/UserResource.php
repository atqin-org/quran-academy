<?php

namespace App\Http\Resources\V1;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** @example 12 */
            'id' => $this->id,
            /**
             * First name.
             *
             * @example أبو بكر
             */
            'name' => $this->name,
            /** @example الصديق */
            'last_name' => $this->last_name,
            /** @example teacher@example.com */
            'email' => $this->email,
            /**
             * `admin` sees every club; other roles see only the clubs (and categories) they were given.
             *
             * @var 'admin'|'moderator'|'staff'|'teacher'
             *
             * @example teacher
             */
            'role' => $this->role,
            /** The profile picture chosen on the website, drawn by the app from these settings. */
            'avatar' => [
                /**
                 * `initials`: the first letters of the name. `boring`: a generated shape. `hashvatar`: a generated gradient or dot pattern.
                 *
                 * @var 'initials'|'boring'|'hashvatar'
                 *
                 * @example initials
                 */
                'style' => $this->avatar_style ?: 'initials',
                /**
                 * Background colour for `initials`, as `#rrggbb`. Null for the default grey.
                 *
                 * @example null
                 */
                'color' => $this->avatar_color,
                /**
                 * Shape for `boring`.
                 *
                 * @var 'beam'|'marble'|'pixel'|'sunset'|'ring'|'bauhaus'|null
                 *
                 * @example null
                 */
                'variant' => $this->avatar_variant,
                /**
                 * Pattern for `hashvatar`.
                 *
                 * @var 'gradient'|'dither'|null
                 *
                 * @example null
                 */
                'mode' => $this->hashvatar_mode,
                /**
                 * Colour family for `hashvatar`.
                 *
                 * @var 'auto'|'ocean'|'sunset'|'forest'|'candy'|'warm'|'mono'|null
                 *
                 * @example null
                 */
                'tones' => $this->hashvatar_tones,
            ],
            /** When true, the app must show the change-password screen; other endpoints answer 403 until then. */
            'must_change_password' => (bool) $this->must_change_password,
            /** Clubs this user can access. All clubs for an admin. */
            'clubs' => $this->accessibleClubs()->map(fn ($club): array => [
                /** @example 1 */
                'id' => $club->id,
                /** @example نادي القرآن الكريم – الرياض */
                'name' => $club->name,
            ])->values(),
        ];
    }
}
