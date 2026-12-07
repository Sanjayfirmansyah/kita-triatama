<?php

namespace Modules\Accounting\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JournalLine extends Model
{
    protected $table = 'acc_journal_lines';

    protected $fillable = [
        'journal_id',
        'company_id',
        'branch_id',
        'coa_id',
        'coa_code_snapshot',
        'line_no',
        'ledger_dc',
        'description',
        'debit',
        'credit',
        'legacy_source',
        'legacy_id',
    ];

    protected function casts(): array
    {
        return [
            'journal_id' => 'integer',
            'company_id' => 'integer',
            'branch_id' => 'integer',
            'coa_id' => 'integer',
            'line_no' => 'integer',
            'debit' => 'decimal:2',
            'credit' => 'decimal:2',
            'legacy_id' => 'integer',
        ];
    }

    public function journal(): BelongsTo
    {
        return $this->belongsTo(Journal::class, 'journal_id');
    }

    public function coa(): BelongsTo
    {
        return $this->belongsTo(ChartOfAccount::class, 'coa_id');
    }
}
