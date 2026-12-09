<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * d94: the sanatorium's weekly schedule and its «otro horario» exceptions take several franjas a day
     * (e.g. closing at noon). `opens_at` / `closes_at` stay as the envelope (first opening, last closing).
     */
    public function up(): void
    {
        Schema::table('clinic_schedules', function (Blueprint $table) {
            /* list<array{start: string, end: string}> HH:MM, sorted, non overlapping */
            $table->json('ranges')->nullable()->after('open_days');
        });

        Schema::table('clinic_schedule_exceptions', function (Blueprint $table) {
            $table->json('ranges')->nullable()->after('closed');
        });

        DB::table('clinic_schedules')->get()->each(function (object $row): void {
            DB::table('clinic_schedules')->where('id', $row->id)->update([
                'ranges' => json_encode([['start' => substr((string) $row->opens_at, 0, 5), 'end' => substr((string) $row->closes_at, 0, 5)]]),
            ]);
        });

        DB::table('clinic_schedule_exceptions')
            ->where('closed', false)
            ->whereNotNull('opens_at')
            ->whereNotNull('closes_at')
            ->get()
            ->each(function (object $row): void {
                DB::table('clinic_schedule_exceptions')->where('id', $row->id)->update([
                    'ranges' => json_encode([['start' => substr((string) $row->opens_at, 0, 5), 'end' => substr((string) $row->closes_at, 0, 5)]]),
                ]);
            });
    }

    public function down(): void
    {
        Schema::table('clinic_schedule_exceptions', function (Blueprint $table) {
            $table->dropColumn('ranges');
        });

        Schema::table('clinic_schedules', function (Blueprint $table) {
            $table->dropColumn('ranges');
        });
    }
};
