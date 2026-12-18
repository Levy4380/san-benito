<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        /* d111: hours of the day at which the reminder mails go out (null = default, 9). */
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->json('send_hours')->nullable()->after('enabled');
        });
    }

    public function down(): void
    {
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->dropColumn('send_hours');
        });
    }
};
