<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        /* d111: when the reminder mail was queued for this date/time; null = not yet. Reset when `starts_at` changes. */
        Schema::table('appointments', function (Blueprint $table) {
            $table->timestamp('reminder_sent_at')->nullable()->after('ends_at');
        });

        Schema::table('surgeries', function (Blueprint $table) {
            $table->timestamp('reminder_sent_at')->nullable()->after('ends_at');
        });
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropColumn('reminder_sent_at');
        });

        Schema::table('surgeries', function (Blueprint $table) {
            $table->dropColumn('reminder_sent_at');
        });
    }
};
