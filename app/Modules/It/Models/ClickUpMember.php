<?php

namespace Modules\It\Models;

use Illuminate\Database\Eloquent\Model;

class ClickUpMember extends Model
{
    protected $table = 'it_clickup_members';

    protected $fillable = [
        'clickup_user_id',
        'name',
        'email',
        'division',
        'role_label',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];
}
