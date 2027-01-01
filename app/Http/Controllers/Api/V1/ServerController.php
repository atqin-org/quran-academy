<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Server', 'Public information about this deployment, used before signing in.', weight: 0)]
class ServerController extends Controller
{
    /**
     * Server discovery.
     *
     * Lets the app confirm that a typed or scanned link points at an Athar server before showing the login
     * form. The QR code an association shares contains the plain base URL of its deployment.
     *
     * @unauthenticated
     */
    public function show(): JsonResponse
    {
        return response()->json([
            /**
             * Name of the association running this deployment.
             *
             * @example نادي القرآن الكريم
             */
            'name' => (string) config('app.name'),
            /**
             * Version of the API served under `/api/v1`. It goes up when endpoints or fields are added;
             * the mobile app refuses a server whose version is lower than the one it was built for.
             * Version 2 added notifications, payments, and creating and editing students. Version 3 added the
             * students archive and managing programs and sessions. Version 4 returns the account in each push.
             *
             * @example 4
             */
            'api_version' => 4,
            /**
             * IANA timezone that all session dates and times are expressed in.
             *
             * @example Africa/Algiers
             */
            'timezone' => (string) config('app.timezone'),
            /** The credential the login form asks for. Always `email` for now. */
            'login_field' => 'email',
        ]);
    }
}
