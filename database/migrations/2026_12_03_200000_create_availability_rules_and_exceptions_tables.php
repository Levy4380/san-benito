<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * d63: weekly schedule (rules: ISO weekdays × time ranges) and exceptions (date range, «no atiende» or
     * «otro horario»). Franjas are computed from them; `availability_windows` keeps only sobreturnos.
     */
    public function up(): void
    {
        Schema::create('availability_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('professional_id')->constrained()->cascadeOnDelete();
            /* list<int> ISO-8601, 1 = lunes … 7 = domingo */
            $table->json('weekdays');
            /* list<array{start: string, end: string}> HH:MM, sorted, non overlapping */
            $table->json('ranges');
            $table->timestamps();
        });

        Schema::create('availability_exceptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('professional_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            $table->date('ends_on');
            /* off = no atiende; custom = otro horario (replaces the weekly rules those days) */
            $table->string('mode', 10);
            $table->boolean('all_day')->default(true);
            $table->time('opens_at')->nullable();
            $table->time('closes_at')->nullable();
            $table->string('reason', 40)->nullable();
            $table->timestamps();
            $table->index(['professional_id', 'starts_on', 'ends_on']);
        });

        $this->pruneDatedWindows();
    }

    /**
     * Public so WeeklyScheduleMigrationTest can run the data step on rows inserted after RefreshDatabase.
     */
    public function pruneDatedWindows(): void
    {
        /*
         * Owner, 2026-12-03: the franjas loaded by date are dropped; only the weekly schedule counts. A short
         * window that is exactly one reservation (a sobreturno) stays, so that reservation keeps its franja.
         * Reservations left outside show up in «Turnos a reprogramar». Not reversible.
         */
        DB::table('availability_windows')
            ->whereNotExists(function ($query): void {
                $query->select(DB::raw(1))
                    ->from('appointments')
                    ->whereColumn('appointments.professional_id', 'availability_windows.professional_id')
                    ->whereColumn('appointments.starts_at', 'availability_windows.starts_at')
                    ->whereColumn('appointments.ends_at', 'availability_windows.ends_at');
            })
            ->delete();
    }

    public function down(): void
    {
        Schema::dropIfExists('availability_exceptions');
        Schema::dropIfExists('availability_rules');
    }
};
