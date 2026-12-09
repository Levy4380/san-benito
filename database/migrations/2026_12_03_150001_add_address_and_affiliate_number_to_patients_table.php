<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * d56: domicilio and número de afiliado of the patient. Nullable in the table because existing rows do
 * not have them; the forms require them (affiliate number only when there is an obra social).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->string('address')->nullable()->after('birth_date');
            $table->string('affiliate_number', 64)->nullable()->after('address');
        });
    }

    public function down(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->dropColumn(['address', 'affiliate_number']);
        });
    }
};
