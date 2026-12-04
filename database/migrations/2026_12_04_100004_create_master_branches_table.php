<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('master_branches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('master_companies')->restrictOnDelete();
            $table->unsignedBigInteger('legacy_id')->nullable()->unique();
            $table->string('code', 40)->unique();
            $table->string('name', 120);
            $table->string('tax_mode', 20)->default('tax');
            $table->string('phone', 40)->nullable();
            $table->string('email', 120)->nullable();
            $table->text('address')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();

            $table->index(['company_id', 'is_active'], 'master_branches_company_active_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('master_branches');
    }
};
