<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Solicitudes anónimas: el correo pasa a ser opcional y quien radica sin
 * correo recibe un código para consultar el estado.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pqrs', function (Blueprint $table) {
            $table->string('requester_email')->nullable()->change();
            $table->boolean('is_anonymous')->default(false)->after('channel');
            $table->string('tracking_code', 16)->nullable()->after('is_anonymous');
        });
    }

    public function down(): void
    {
        Schema::table('pqrs', function (Blueprint $table) {
            $table->dropColumn(['is_anonymous', 'tracking_code']);
        });
    }
};
