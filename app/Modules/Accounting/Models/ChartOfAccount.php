<?php

namespace Modules\Accounting\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

class ChartOfAccount extends Model
{
    use LogsActivity;

    protected $table = 'acc_chart_of_accounts';

    protected $fillable = [
        'company_id',
        'branch_id',
        'parent_id',
        'lft',
        'rght',
        'sort_order',
        'level',
        'code',
        'parent_account',
        'header_account',
        'sub_header_account',
        'name',
        'journal_type',
        'normal_balance',
        'groups',
        'is_contra',
        'is_postable',
        'beginning_balance_debit',
        'beginning_balance_credit',
        'beginning_balance_date',
        'description',
        'is_active',
        'legacy_source',
        'legacy_id',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'company_id' => 'integer',
            'branch_id' => 'integer',
            'parent_id' => 'integer',
            'lft' => 'integer',
            'rght' => 'integer',
            'sort_order' => 'integer',
            'level' => 'integer',
            'is_contra' => 'boolean',
            'is_postable' => 'boolean',
            'is_active' => 'boolean',
            'beginning_balance_debit' => 'decimal:2',
            'beginning_balance_credit' => 'decimal:2',
            'beginning_balance_date' => 'date:Y-m-d',
            'legacy_id' => 'integer',
            'created_by' => 'integer',
            'updated_by' => 'integer',
        ];
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function scopePostable(Builder $query): Builder
    {
        return $query->where('is_postable', true);
    }

    public function extractCodeSegment(): string
    {
        $segments = explode('.', (string) $this->code);
        $index = max(0, ((int) $this->level) - 1);

        return $segments[$index] ?? (string) $this->code;
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly([
                'company_id',
                'parent_id',
                'level',
                'code',
                'name',
                'journal_type',
                'normal_balance',
                'groups',
                'is_contra',
                'is_postable',
                'beginning_balance_debit',
                'beginning_balance_credit',
                'beginning_balance_date',
                'is_active',
            ])
            ->logOnlyDirty();
    }
}
