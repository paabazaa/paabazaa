<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Every course is free and open for now. Existing courses are switched to free; payment history is
 * left untouched. (Prices can come back later via PAYMENTS_ENABLED in config/platform.php.)
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('courses')->update(['price_type' => 'free', 'price' => 0, 'sale_price' => null, 'sale_ends_at' => null]);
    }

    public function down(): void
    {
        // The old prices are not recoverable from here and nothing needs them restored.
    }
};
