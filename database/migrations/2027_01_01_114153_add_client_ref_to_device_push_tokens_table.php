<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('device_push_tokens', function (Blueprint $table) {
            // What the app calls the account this device is registered for. Sent back in every push,
            // so a phone signed in to several servers opens the right account.
            $table->string('client_ref')->nullable()->after('device_name');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('device_push_tokens', function (Blueprint $table) {
            $table->dropColumn('client_ref');
        });
    }
};
