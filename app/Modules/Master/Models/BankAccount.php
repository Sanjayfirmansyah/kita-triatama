<?php

namespace Modules\Master\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

class BankAccount extends Model
{
    use LogsActivity;

    protected $table = 'master_bank_accounts';

    protected $fillable = [
        'company_id',
        'branch_id',
        'code',
        'account_type',
        'bank_name',
        'account_number',
        'account_holder',
        'currency',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'company_id' => 'integer',
            'branch_id' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'company_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['company_id', 'branch_id', 'code', 'account_type', 'bank_name', 'account_number', 'account_holder', 'currency', 'is_active'])
            ->logOnlyDirty();
    }
}
