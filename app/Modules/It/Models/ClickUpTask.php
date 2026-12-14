<?php

namespace Modules\It\Models;

use Illuminate\Database\Eloquent\Model;

class ClickUpTask extends Model
{
    protected $table = 'it_clickup_tasks';

    protected $fillable = [
        'clickup_id',
        'task_code',
        'title',
        'description',
        'pillar',
        'folder_id',
        'list_id',
        'list_name',
        'is_subtask',
        'status',
        'priority',
        'assignees_json',
        'primary_assignee',
        'assignee_source',
        'start_date',
        'due_date',
        'date_updated_ms',
        'tags_json',
        'clickup_url',
        'blocker_note',
        'solution_note',
        'synced_at',
    ];

    protected $casts = [
        'is_subtask' => 'boolean',
        'assignees_json' => 'array',
        'tags_json' => 'array',
        'start_date' => 'date:Y-m-d',
        'due_date' => 'date:Y-m-d',
        'synced_at' => 'datetime',
    ];
}
