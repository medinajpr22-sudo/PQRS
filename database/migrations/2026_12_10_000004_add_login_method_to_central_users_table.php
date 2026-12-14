<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Forma de ingreso de los super administradores (contraseña, Microsoft o
 * ambas), igual que los usuarios de empresa. Por defecto, ambas.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'login_method')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('login_method', 20)->default('both')->after('password');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'login_method')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('login_method');
            });
        }
    }
};
