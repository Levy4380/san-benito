<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * d88: staff creates accounts without a password. `users.password` null = invitation pending (the account works
 * for turnos, agenda and cirugías but cannot log in). The invitation link is a one-use token with expiry kept in
 * `account_invitation_tokens` (same shape as `password_reset_tokens`, used by the `invitations` password broker).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('password')->nullable()->change();
            $table->timestamp('invitation_sent_at')->nullable()->after('password');
        });

        Schema::create('account_invitation_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('account_invitation_tokens');

        /* A pending account gets an unusable random password back (nobody knows it; «Olvidé mi contraseña» works). */
        DB::table('users')
            ->whereNull('password')
            ->orderBy('id')
            ->each(function (object $user): void {
                DB::table('users')->where('id', $user->id)->update(['password' => bcrypt(bin2hex(random_bytes(32)))]);
            });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('invitation_sent_at');
            $table->string('password')->nullable(false)->change();
        });
    }
};
