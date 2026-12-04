<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('acc_chart_of_accounts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('company_id')->index();
            $table->unsignedBigInteger('branch_id')->nullable()->index();
            $table->unsignedBigInteger('parent_id')->nullable()->index();
            $table->unsignedInteger('lft')->default(0);
            $table->unsignedInteger('rght')->default(0);
            $table->unsignedInteger('sort_order')->default(0);
            $table->unsignedTinyInteger('level')->default(1);
            $table->string('code', 60);
            $table->string('parent_account', 60)->nullable();
            $table->string('header_account', 30)->nullable();
            $table->string('sub_header_account', 30)->nullable();
            $table->string('name', 255);
            $table->string('journal_type', 60);
            $table->string('normal_balance', 1)->default('D');
            $table->string('groups', 20)->default('neraca');
            $table->boolean('is_contra')->default(false);
            $table->boolean('is_postable')->default(false);
            $table->decimal('beginning_balance_debit', 20, 2)->default(0.00);
            $table->decimal('beginning_balance_credit', 20, 2)->default(0.00);
            $table->date('beginning_balance_date')->nullable();
            $table->string('description', 255)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->string('legacy_source', 60)->nullable();
            $table->unsignedBigInteger('legacy_id')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();

            $table->index(['company_id', 'code'], 'acc_coa_company_code_idx');
            $table->index(['company_id', 'level', 'lft'], 'acc_coa_company_level_lft_idx');
            $table->index(['company_id', 'parent_id', 'sort_order'], 'acc_coa_company_parent_sort_idx');
            $table->index(['company_id', 'journal_type'], 'acc_coa_company_jtype_idx');
            $table->index(['company_id', 'name'], 'acc_coa_company_name_idx');
            $table->unique(['company_id', 'legacy_source', 'legacy_id'], 'acc_coa_company_legacy_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('acc_chart_of_accounts');
    }
};
