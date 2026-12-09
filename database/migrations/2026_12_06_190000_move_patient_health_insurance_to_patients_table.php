<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * d86: a patient has a single obra social, stored as `patients.health_insurance_id` (null = Particular)
 * instead of the 0..1 pivot `patient_health_insurance`. Existing rows are copied over (the pivot was
 * already unique per patient; if a patient somehow had more than one, the oldest row wins).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->foreignId('health_insurance_id')
                ->nullable()
                ->after('address')
                ->constrained('health_insurances')
                ->nullOnDelete();
        });

        if (Schema::hasTable('patient_health_insurance')) {
            DB::table('patient_health_insurance')
                ->orderBy('id')
                ->each(function (object $row): void {
                    DB::table('patients')
                        ->where('id', $row->patient_id)
                        ->whereNull('health_insurance_id')
                        ->update(['health_insurance_id' => $row->health_insurance_id]);
                });

            Schema::drop('patient_health_insurance');
        }

        /* Particular has no número de afiliado (d56). */
        DB::table('patients')->whereNull('health_insurance_id')->update(['affiliate_number' => null]);
    }

    public function down(): void
    {
        Schema::create('patient_health_insurance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('health_insurance_id')->constrained('health_insurances')->cascadeOnDelete();
            $table->timestamps();

            $table->unique('patient_id');
            $table->unique(['patient_id', 'health_insurance_id']);
        });

        DB::table('patients')
            ->whereNotNull('health_insurance_id')
            ->orderBy('id')
            ->each(function (object $patient): void {
                DB::table('patient_health_insurance')->insert([
                    'patient_id' => $patient->id,
                    'health_insurance_id' => $patient->health_insurance_id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            });

        Schema::table('patients', function (Blueprint $table) {
            $table->dropConstrainedForeignId('health_insurance_id');
        });
    }
};
