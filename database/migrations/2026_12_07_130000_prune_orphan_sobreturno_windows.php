<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * d100: sobreturno windows whose reservation was moved or cancelled stayed behind and offered «Asignar turno»
     * outside the schedule. Drops the future ones that no reservation uses (same rule as d63: a window is kept only
     * while it is exactly one reservation). Not reversible.
     */
    public function up(): void
    {
        DB::table('availability_windows')
            ->where('starts_at', '>', now())
            ->whereNotExists(function ($query): void {
                $query->select(DB::raw(1))
                    ->from('appointments')
                    ->whereColumn('appointments.professional_id', 'availability_windows.professional_id')
                    ->whereColumn('appointments.starts_at', 'availability_windows.starts_at')
                    ->whereColumn('appointments.ends_at', 'availability_windows.ends_at');
            })
            ->delete();
    }

    public function down(): void {}
};
