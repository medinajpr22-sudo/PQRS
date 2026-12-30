<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * País de la sede (código ISO de 2 letras). Los días hábiles de sus PQRSF
     * se cuentan con los festivos de ese país: Colombia por defecto, y por
     * ejemplo «DO» para la sede de Santo Domingo (República Dominicana).
     */
    public function up(): void
    {
        Schema::table('sedes', function (Blueprint $table) {
            $table->string('country', 2)->default('CO')->after('code');
        });
    }

    public function down(): void
    {
        Schema::table('sedes', function (Blueprint $table) {
            $table->dropColumn('country');
        });
    }
};
