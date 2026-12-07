<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('acc_journals', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('company_id')->index();
            $table->unsignedBigInteger('branch_id')->nullable()->index();
            $table->string('journal_no', 60);
            $table->string('code_revision', 255)->nullable();
            $table->string('journal_type', 60);
            $table->date('journal_date');
            $table->date('posting_date')->nullable();
            $table->string('status', 20)->default('draft');
            $table->string('source_module', 60)->nullable();
            $table->string('reference_no', 100)->nullable();
            $table->string('subject', 255)->nullable();
            $table->string('partner_name', 255)->nullable();
            $table->string('tax_flag', 10)->nullable();
            $table->text('description')->nullable();
            $table->decimal('total_debit', 20, 2)->default(0.00);
            $table->decimal('total_credit', 20, 2)->default(0.00);
            $table->boolean('is_balanced')->default(true);
            $table->string('legacy_source', 60)->nullable();
            $table->unsignedBigInteger('legacy_id')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();

            $table->index(['company_id', 'journal_date', 'status'], 'acc_j_company_date_status_idx');
            $table->index(['company_id', 'journal_type', 'journal_date'], 'acc_j_company_type_date_idx');
            $table->index(['company_id', 'journal_no'], 'acc_j_company_no_idx');
            $table->index(['company_id', 'is_balanced'], 'acc_j_company_balanced_idx');
            $table->unique(['company_id', 'legacy_source', 'legacy_id'], 'acc_j_company_legacy_unique');
        });

        Schema::create('acc_journal_lines', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('journal_id')->index();
            $table->unsignedBigInteger('company_id')->index();
            $table->unsignedBigInteger('branch_id')->nullable();
            $table->unsignedBigInteger('coa_id')->nullable()->index();
            $table->string('coa_code_snapshot', 60)->nullable();
            $table->unsignedInteger('line_no')->default(1);
            $table->string('ledger_dc', 1)->nullable();
            $table->string('description', 255)->nullable();
            $table->decimal('debit', 20, 2)->default(0.00);
            $table->decimal('credit', 20, 2)->default(0.00);
            $table->string('legacy_source', 60)->nullable();
            $table->unsignedBigInteger('legacy_id')->nullable();
            $table->timestamps();

            $table->index(['company_id', 'coa_id', 'journal_id'], 'acc_jl_company_coa_journal_idx');
            $table->index(['journal_id', 'line_no'], 'acc_jl_journal_line_idx');
            $table->unique(['company_id', 'legacy_source', 'legacy_id'], 'acc_jl_company_legacy_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('acc_journal_lines');
        Schema::dropIfExists('acc_journals');
    }
};
