<?php

use App\Support\Sla;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Desde cuándo una PQRSF abierta está «por vencer» (semáforo amarillo).
     * Depende del plazo de cada una (ver Sla::warnAt), por eso se guarda.
     */
    public function up(): void
    {
        Schema::table('pqrs', function (Blueprint $table) {
            $table->timestamp('warn_at')->nullable()->after('due_at')->index();
        });

        DB::table('pqrs')->whereNotNull('due_at')->orderBy('id')->select(['id', 'created_at', 'received_at', 'due_at'])
            ->chunkById(500, function ($rows) {
                foreach ($rows as $row) {
                    DB::table('pqrs')->where('id', $row->id)->update([
                        'warn_at' => Sla::warnAt(Carbon::parse($row->received_at ?? $row->created_at), Carbon::parse($row->due_at)),
                    ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('pqrs', function (Blueprint $table) {
            $table->dropIndex(['warn_at']);
            $table->dropColumn('warn_at');
        });
    }
};
