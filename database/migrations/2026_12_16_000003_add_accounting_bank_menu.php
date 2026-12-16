<?php

use Database\Seeders\AccountingBankMenuSeeder;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        app(AccountingBankMenuSeeder::class)->run();
    }

    public function down(): void
    {
        // Preserve sidebar entries that administrators may have edited after deployment.
    }
};
