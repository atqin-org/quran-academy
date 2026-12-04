<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\V1\HizbResource;
use App\Models\Hizb;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

#[Group('Reference data', 'Static data the app caches on the device.', weight: 2)]
class QuranController extends Controller
{
    /**
     * Ahzab and athman.
     *
     * All 60 ahzab in order, each with its 8 athman. Every write endpoint takes these database `id`s
     * (`hizb_id`, `thoman_id`), not the 1–60 / 1–8 numbers shown to the user.
     * The data never changes, so fetch it once and cache it.
     */
    public function ahzab(): AnonymousResourceCollection
    {
        return HizbResource::collection(
            Hizb::query()->with('athman')->orderBy('number')->get()
        );
    }
}
