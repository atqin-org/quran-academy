<?php

namespace App\Http\Resources\V1;

use App\Models\ProgramSession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One session's attendance sheet. Expects a `sheetStudents` relation set from ProgramSession::sheetQuery().
 *
 * @mixin ProgramSession
 */
class SessionSheetResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** The session, with its program. */
            'session' => new SessionResource($this->resource),
            /** The roster, sorted by first name. Also the list to pick a classmate listener (المستظهر) from. */
            'students' => SessionStudentResource::collection($this->getRelation('sheetStudents')),
        ];
    }
}
