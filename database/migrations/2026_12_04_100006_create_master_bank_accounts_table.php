<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('master_bank_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('master_companies')->restrictOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained('master_branches')->nullOnDelete();
            $table->string('code', 40)->unique();
            $table->string('account_type', 20)->default('bank');
            $table->string('bank_name', 100);
            $table->string('account_number', 60)->nullable();
            $table->string('account_holder', 150);
            $table->string('currency', 10)->default('IDR');
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();

            $table->index(['company_id', 'account_type', 'is_active'], 'master_bank_accounts_lookup_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('master_bank_accounts');
    }
};
