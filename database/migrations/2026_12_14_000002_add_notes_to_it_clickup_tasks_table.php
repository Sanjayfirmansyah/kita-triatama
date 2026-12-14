<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('it_clickup_tasks', function (Blueprint $table) {
            $table->text('description')->nullable()->after('title');
            $table->text('blocker_note')->nullable()->after('clickup_url');
            $table->text('solution_note')->nullable()->after('blocker_note');
        });
    }

    public function down(): void
    {
        Schema::table('it_clickup_tasks', function (Blueprint $table) {
            $table->dropColumn(['description', 'blocker_note', 'solution_note']);
        });
    }
};
