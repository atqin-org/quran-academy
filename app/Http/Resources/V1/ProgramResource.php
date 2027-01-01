<?php

namespace App\Http\Resources\V1;

use App\Models\Program;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Program
 */
class ProgramResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** @example 3 */
            'id' => $this->id,
            /** @example البرنامج الصيفي الأول */
            'name' => $this->name,
            'subject' => $this->whenLoaded('subject', fn (): ?array => $this->subject ? [
                /** @example 1 */
                'id' => $this->subject->id,
                /** @example القرآن الكريم */
                'name' => $this->subject->name,
            ] : null),
            'club' => $this->whenLoaded('club', fn (): array => [
                /** @example 1 */
                'id' => $this->club->id,
                /** @example نادي القرآن الكريم – الرياض */
                'name' => $this->club->name,
            ]),
            'category' => $this->whenLoaded('category', fn (): array => [
                /** @example 2 */
                'id' => $this->category->id,
                /** @example الأشبال */
                'name' => $this->category->name,
            ]),
            /** The group (فوج) the program targets, or null when it covers the whole category. */
            'group' => $this->whenLoaded('group', fn (): ?array => $this->group ? [
                /** @example 4 */
                'id' => $this->group->id,
                /** @example أ */
                'name' => $this->group->name,
            ] : null),
            /**
             * @format date
             *
             * @example 2026-09-01
             */
            'start_date' => $this->start_date?->format('Y-m-d'),
            /**
             * @format date
             *
             * @example 2026-12-31
             */
            'end_date' => $this->end_date?->format('Y-m-d'),
            /**
             * English day names the program meets on. Programs saved by the app or the web form use three letters.
             *
             * @var array<int, string>
             *
             * @example ["Sat","Tue"]
             */
            'days_of_week' => array_values((array) ($this->days_of_week ?? [])),
            /**
             * Sessions of every status. Only in the list.
             *
             * @example 34
             */
            'sessions_count' => $this->whenCounted('sessions'),
            /**
             * Whether this user may edit or delete the program and add, move, cancel or mark optional its sessions.
             * False for a user limited to some groups when the program is for the whole category: they still open
             * its sessions and record their own students. Added in API version 6; treat a missing value as true.
             *
             * @example true
             */
            'can_manage' => (bool) ($request->user()?->canManageProgram($this->resource) ?? true),
            /** Every session of the program, oldest first, canceled ones included. Only in the detail. */
            'sessions' => SessionResource::collection($this->whenLoaded('sessions')),
        ];
    }
}
