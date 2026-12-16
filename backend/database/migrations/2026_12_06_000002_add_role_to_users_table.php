<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('role_id')->nullable()->after('email');
            $table->boolean('is_active')->default(true)->after('role_id');
            $table->foreign('role_id')->references('id')->on('roles')->onDelete('set null');
            $table->index('role_id');
        });

        // Assign the default role to existing users. Plain SQL on purpose: migrations must not
        // depend on Eloquent models, which change over time (soft deletes, scopes) after this runs.
        \DB::statement("update users set role_id = (select id from roles where name = 'student') where role_id is null");
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
            $table->dropColumn(['role_id', 'is_active']);
        });
    }
};