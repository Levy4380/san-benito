<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * d91: how many slots per day the patient is offered (the earliest ones, default 3), and turnos of 40 minutes
 * by default for new professionals. Existing durations are not touched.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('professionals', function (Blueprint $table): void {
            $table->unsignedTinyInteger('patient_visible_slots')->default(3)->after('slot_duration_minutes');
            $table->unsignedSmallInteger('slot_duration_minutes')->default(40)->change();
        });
    }

    public function down(): void
    {
        Schema::table('professionals', function (Blueprint $table): void {
            $table->dropColumn('patient_visible_slots');
            $table->unsignedSmallInteger('slot_duration_minutes')->default(20)->change();
        });
    }
};
