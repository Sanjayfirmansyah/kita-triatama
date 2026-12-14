<?php

namespace Modules\It\Models;

use Illuminate\Database\Eloquent\Model;

class ClickUpSyncLog extends Model
{
    protected $table = 'it_clickup_sync_logs';

    protected $fillable = [
        'source',
        'status',
        'total_tasks',
        'summary_json',
        'error_message',
        'synced_by',
        'synced_at',
    ];

    protected $casts = [
        'summary_json' => 'array',
        'synced_at' => 'datetime',
    ];
}
