<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** d107: how many days ahead the patient is offered turnos (default 60, the old fixed horizon). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('professionals', function (Blueprint $table): void {
            $table->unsignedSmallInteger('booking_horizon_days')->default(60)->after('patient_visible_slots');
        });
    }

    public function down(): void
    {
        Schema::table('professionals', function (Blueprint $table): void {
            $table->dropColumn('booking_horizon_days');
        });
    }
};
