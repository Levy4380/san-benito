<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * d94: an «otro horario» exception of a professional takes several franjas. `opens_at` / `closes_at` stay as
     * the envelope. «No atiende» is always the whole day from now on; rows with hours already saved keep working.
     */
    public function up(): void
    {
        Schema::table('availability_exceptions', function (Blueprint $table) {
            /* list<array{start: string, end: string}> HH:MM, only for mode = custom */
            $table->json('ranges')->nullable()->after('closes_at');
        });

        DB::table('availability_exceptions')
            ->where('mode', 'custom')
            ->whereNotNull('opens_at')
            ->whereNotNull('closes_at')
            ->get()
            ->each(function (object $row): void {
                DB::table('availability_exceptions')->where('id', $row->id)->update([
                    'ranges' => json_encode([['start' => substr((string) $row->opens_at, 0, 5), 'end' => substr((string) $row->closes_at, 0, 5)]]),
                ]);
            });
    }

    public function down(): void
    {
        Schema::table('availability_exceptions', function (Blueprint $table) {
            $table->dropColumn('ranges');
        });
    }
};
