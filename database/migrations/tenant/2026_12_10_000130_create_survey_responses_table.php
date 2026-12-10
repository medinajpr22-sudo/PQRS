<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Respuestas de la encuesta de satisfacción (anónimas).
     *
     * Las preguntas base tienen su columna (para los indicadores); las que
     * crea la empresa van en «answers». created_at es la marca temporal del
     * envío.
     */
    public function up(): void
    {
        Schema::create('survey_responses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sede_id')->nullable()->constrained('sedes')->nullOnDelete();
            $table->string('eps', 120)->nullable();
            $table->string('program', 120)->nullable();
            // Escala de 1 (muy mala) a 5 (muy buena).
            $table->unsignedTinyInteger('experience')->nullable();
            // Recomendación de 0 a 10 (NPS).
            $table->unsignedTinyInteger('recommend')->nullable();
            $table->boolean('rights')->nullable();
            $table->unsignedTinyInteger('humanization')->nullable();
            $table->unsignedTinyInteger('humanization_program')->nullable();
            // Nulo si respondió «No aplica» (pharmacy_na) o no se preguntó.
            $table->unsignedTinyInteger('pharmacy')->nullable();
            $table->boolean('pharmacy_na')->default(false);
            $table->text('observations')->nullable();
            $table->json('answers')->nullable();
            // Huella de la conexión (sin guardar la IP) para detectar abusos.
            $table->string('ip_hash', 64)->nullable();
            $table->timestamps();

            $table->index('created_at');
            $table->index(['sede_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('survey_responses');
    }
};
