<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('code', 50)->nullable()->unique()->after('id');
            $table->string('phone', 30)->nullable()->after('email');
            $table->string('division', 100)->nullable()->after('phone');
            $table->string('position', 100)->nullable()->after('division');
            $table->unsignedBigInteger('default_company_id')->nullable()->index()->after('position');
            $table->unsignedBigInteger('default_branch_id')->nullable()->index()->after('default_company_id');
            $table->boolean('is_active')->default(true)->index()->after('default_branch_id');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['code']);
            $table->dropIndex(['default_company_id']);
            $table->dropIndex(['default_branch_id']);
            $table->dropIndex(['is_active']);
            $table->dropColumn([
                'code',
                'phone',
                'division',
                'position',
                'default_company_id',
                'default_branch_id',
                'is_active',
            ]);
        });
    }
};
