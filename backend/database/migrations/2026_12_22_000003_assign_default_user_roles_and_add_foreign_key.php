<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private function hasRoleForeignKey(): bool
    {
        if (DB::getDriverName() === 'sqlite') {
            foreach (DB::select("PRAGMA foreign_key_list('users')") as $foreignKey) {
                if (($foreignKey->from ?? null) === 'role_id' && ($foreignKey->table ?? null) === 'roles') {
                    return true;
                }
            }

            return false;
        }

        if (DB::getDriverName() === 'mysql') {
            return count(DB::select(
                "SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
                 WHERE TABLE_SCHEMA = DATABASE()
                   AND TABLE_NAME = 'users'
                   AND COLUMN_NAME = 'role_id'
                   AND REFERENCED_TABLE_NAME = 'roles'"
            )) > 0;
        }

        return false;
    }

    public function up(): void
    {
        if (Schema::hasTable('roles') && Schema::hasColumn('users', 'role_id')) {
            $studentRoleId = DB::table('roles')->where('name', 'student')->value('id');
            if ($studentRoleId) {
                DB::table('users')->whereNull('role_id')->update(['role_id' => $studentRoleId]);
            }

            if (!$this->hasRoleForeignKey()) {
                Schema::table('users', function (Blueprint $table) {
                    $table->foreign('role_id')->references('id')->on('roles')->nullOnDelete();
                });
            }
        }
    }

    public function down(): void
    {
        if ($this->hasRoleForeignKey()) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropForeign(['role_id']);
            });
        }
    }
};
