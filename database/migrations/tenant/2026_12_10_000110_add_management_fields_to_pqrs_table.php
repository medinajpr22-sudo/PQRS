<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Datos de la gestión interna (formato FO-127):
     *
     *   - received_at: cuándo se recibió (apertura del buzón, llegada del
     *     correo o del escrito). El plazo se cuenta desde aquí.
     *   - complaint_area: área a la que va dirigida una queja.
     *   - reason / reason_group: motivo principal de la queja o del reclamo
     *     (los reclamos tienen grupo: «Demoras», «Acceso / Citas»…).
     *   - quality_attribute: atributo de la calidad (quejas y reclamos).
     *   - registered_by: quién la registró desde el panel (nulo si llegó por
     *     el portal).
     */
    public function up(): void
    {
        Schema::table('pqrs', function (Blueprint $table) {
            $table->timestamp('received_at')->nullable()->after('channel');
            $table->string('complaint_area', 150)->nullable()->after('service');
            $table->string('reason_group', 80)->nullable()->after('complaint_area');
            $table->string('reason', 150)->nullable()->after('reason_group');
            $table->string('quality_attribute', 80)->nullable()->after('reason');
            $table->foreignId('registered_by')->nullable()->after('assigned_to')->constrained('users')->nullOnDelete();
            $table->index(['channel', 'received_at']);
        });

        // Las que ya existen se recibieron cuando se radicaron.
        DB::table('pqrs')->whereNull('received_at')->update(['received_at' => DB::raw('created_at')]);
    }

    public function down(): void
    {
        Schema::table('pqrs', function (Blueprint $table) {
            $table->dropIndex(['channel', 'received_at']);
            $table->dropConstrainedForeignId('registered_by');
            $table->dropColumn(['received_at', 'complaint_area', 'reason_group', 'reason', 'quality_attribute']);
        });
    }
};
