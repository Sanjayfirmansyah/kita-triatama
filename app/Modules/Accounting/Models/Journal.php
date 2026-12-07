<?php

namespace Modules\Accounting\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

class Journal extends Model
{
    use LogsActivity;

    protected $table = 'acc_journals';

    protected $fillable = [
        'company_id',
        'branch_id',
        'journal_no',
        'code_revision',
        'journal_type',
        'journal_date',
        'posting_date',
        'status',
        'source_module',
        'reference_no',
        'subject',
        'partner_name',
        'tax_flag',
        'description',
        'total_debit',
        'total_credit',
        'is_balanced',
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
            'journal_date' => 'date:Y-m-d',
            'posting_date' => 'date:Y-m-d',
            'total_debit' => 'decimal:2',
            'total_credit' => 'decimal:2',
            'is_balanced' => 'boolean',
            'legacy_id' => 'integer',
            'created_by' => 'integer',
            'updated_by' => 'integer',
        ];
    }

    public function lines(): HasMany
    {
        return $this->hasMany(JournalLine::class, 'journal_id');
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly([
                'company_id',
                'journal_no',
                'journal_type',
                'journal_date',
                'posting_date',
                'status',
                'total_debit',
                'total_credit',
                'is_balanced',
            ])
            ->logOnlyDirty();
    }
}
