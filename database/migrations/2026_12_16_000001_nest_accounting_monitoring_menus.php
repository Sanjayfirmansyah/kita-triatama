<?php

use Database\Seeders\AccountingMonitoringMenuSeeder;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        app(AccountingMonitoringMenuSeeder::class)->run();
    }

    public function down(): void
    {
        // Preserve sidebar entries that administrators may have edited after deployment.
    }
};
