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
        ];
    }
}
