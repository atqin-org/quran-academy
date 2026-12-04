<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\V1\ProgramResource;
use App\Models\Program;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

#[Group('Sessions', 'Programs, the sessions they schedule, and each session\'s attendance sheet.', weight: 3)]
class ProgramController extends Controller
{
    /**
     * List programs.
     *
     * Every program the user can access, sorted by name. Not paginated. Use the `id`s as the
     * `program_id` filter of `GET /sessions` and `GET /statistics/summary` (the filter chips on the home screen).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $programs = $request->user()
            ->constrainQuery(Program::query())
            ->with(['club', 'category', 'group'])
            ->orderBy('name')
            ->get();

        return ProgramResource::collection($programs);
    }
}
