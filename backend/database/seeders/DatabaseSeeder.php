<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    /**
     * Test data for development and testing only:  php artisan migrate:fresh --seed
     *
     * Roles (student, instructor, admin) are NOT seeded here: the migrations create them, and the live
     * site needs them too. Everything below is fake, with a published password, so it must never reach
     * the live database.
     */
    public function run(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('Refusing to seed test data into production (APP_ENV=production).');
        }

        $this->call(DemoDataSeeder::class);
    }
}
