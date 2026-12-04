<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('core_menus', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('parent_id')->nullable()->index();
            $table->string('group_label', 80);
            $table->unsignedSmallInteger('group_order')->default(10);
            $table->string('title', 100);
            $table->string('url', 200)->default('#');
            $table->string('icon', 60)->nullable();
            $table->string('permission_name', 120)->nullable()->index();
            $table->string('badge', 30)->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();

            $table->index(['is_active', 'group_order', 'sort_order'], 'core_menus_order_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('core_menus');
    }
};
