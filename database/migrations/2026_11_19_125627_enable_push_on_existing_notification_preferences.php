<?php

use App\Models\NotificationPreference;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Push was hard-coded to false while the mobile app did not exist, so no
     * stored value reflects a user choice. Turn it on to match the new default.
     */
    public function up(): void
    {
        NotificationPreference::query()->update(['push' => true]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        NotificationPreference::query()->update(['push' => false]);
    }
};
