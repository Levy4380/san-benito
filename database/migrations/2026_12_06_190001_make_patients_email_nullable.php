<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * d86: the email is required only when the patient has an account; a chart without account may have none.
 * The unique index stays (several NULLs are allowed).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->string('email')->nullable()->change();
        });
    }

    public function down(): void
    {
        DB::table('patients')
            ->whereNull('email')
            ->orderBy('id')
            ->each(function (object $patient): void {
                DB::table('patients')->where('id', $patient->id)->update(['email' => 'sin-correo-'.$patient->id.'@invalid.local']);
            });

        Schema::table('patients', function (Blueprint $table) {
            $table->string('email')->nullable(false)->change();
        });
    }
};
