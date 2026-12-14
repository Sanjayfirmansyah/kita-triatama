<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('it_clickup_members', function (Blueprint $table) {
            $table->id();
            $table->string('clickup_user_id', 40)->unique();
            $table->string('name', 120);
            $table->string('email', 160)->nullable();
            $table->string('division', 60);
            $table->string('role_label', 120)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('it_clickup_tasks', function (Blueprint $table) {
            $table->id();
            $table->string('clickup_id', 40)->unique();
            $table->string('task_code', 40)->nullable()->index();
            $table->string('title', 300);
            $table->string('pillar', 60)->index();
            $table->string('folder_id', 40)->nullable();
            $table->string('list_id', 40)->nullable()->index();
            $table->string('list_name', 160);
            $table->boolean('is_subtask')->default(false);
            $table->string('status', 40)->default('to do')->index();
            $table->string('priority', 20)->default('normal')->index();
            $table->json('assignees_json')->nullable();
            $table->string('primary_assignee', 120)->nullable()->index();
            $table->string('assignee_source', 30)->default('pic_mapping');
            $table->date('start_date')->nullable();
            $table->date('due_date')->nullable()->index();
            $table->unsignedBigInteger('date_updated_ms')->nullable();
            $table->json('tags_json')->nullable();
            $table->string('clickup_url', 255)->nullable();
            $table->timestamp('synced_at')->nullable();
            $table->timestamps();
        });

        Schema::create('it_clickup_sync_logs', function (Blueprint $table) {
            $table->id();
            $table->string('source', 40);
            $table->string('status', 20);
            $table->unsignedInteger('total_tasks')->default(0);
            $table->json('summary_json')->nullable();
            $table->text('error_message')->nullable();
            $table->unsignedBigInteger('synced_by')->nullable();
            $table->timestamp('synced_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('it_clickup_sync_logs');
        Schema::dropIfExists('it_clickup_tasks');
        Schema::dropIfExists('it_clickup_members');
    }
};
