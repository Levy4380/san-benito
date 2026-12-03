<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * d55: the professional keeps its own identity (name, email, phone, DNI, gender, degree) so it can exist
 * without a `users` row (same pattern as patients, 2026_09_29). Existing rows copy name/email/phone from
 * their user; DNI stays null for them until staff loads it, and gender/degree default to male/doctor.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('professionals', function (Blueprint $table) {
            $table->string('name')->nullable()->after('user_id');
            $table->string('email')->nullable()->after('name');
            $table->string('phone')->nullable()->after('email');
            $table->string('dni')->nullable()->after('phone');
            $table->string('gender', 16)->default('male')->after('dni');
            $table->string('degree', 16)->default('doctor')->after('gender');
        });

        DB::table('professionals')->orderBy('id')->lazyById()->each(function (object $professional): void {
            $user = DB::table('users')->where('id', $professional->user_id)->first();

            DB::table('professionals')->where('id', $professional->id)->update([
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
            ]);
        });

        // The constraint kept its pre-rename name (2026_10_14 renamed `doctors` → `professionals`).
        Schema::table('professionals', function (Blueprint $table) {
            $table->dropForeign('doctors_user_id_foreign');
        });

        DB::statement('ALTER TABLE professionals MODIFY user_id BIGINT UNSIGNED NULL');
        DB::statement('ALTER TABLE professionals MODIFY name VARCHAR(255) NOT NULL');

        Schema::table('professionals', function (Blueprint $table) {
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
            $table->unique('email');
            $table->unique('dni');
        });
    }

    public function down(): void
    {
        Schema::table('professionals', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropUnique(['email']);
            $table->dropUnique(['dni']);
        });

        DB::table('professionals')->whereNull('user_id')->delete();

        DB::statement('ALTER TABLE professionals MODIFY user_id BIGINT UNSIGNED NOT NULL');

        Schema::table('professionals', function (Blueprint $table) {
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $table->dropColumn(['name', 'email', 'phone', 'dni', 'gender', 'degree']);
        });
    }
};
