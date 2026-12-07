<?php

namespace Modules\Accounting\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Accounting\Services\CoaService;
use Modules\Master\Models\Company;

class SyncLegacyJournalsCommand extends Command
{
    protected $signature = 'legacy:sync-journals
        {--company=all : Target entitas (all, artama, atau triata)}
        {--fresh : Hapus jurnal legacy PT target sebelum sync ulang}';

    protected $description = 'Sinkronisasi idempotent histori jurnal & baris jurnal dari u1257849_triatama ke acc_journals & acc_journal_lines';

    public function handle(CoaService $coaService): int
    {
        $target = strtolower((string) $this->option('company'));
        $fresh = (bool) $this->option('fresh');

        $configs = [
            'artama' => [
                'journal_table' => 'artama_acc_journals',
                'line_table' => 'artama_acc_journal_lines',
                'coa_table' => 'artama_acc_chart_of_accounts',
                'fk_journal' => 'artama_acc_journal_id',
                'fk_coa' => 'artama_acc_chart_of_account_id',
                'fk_coa_code' => 'artama_acc_chart_of_account_code',
            ],
            'triata' => [
                'journal_table' => 'triata_acc_journals',
                'line_table' => 'triata_acc_journal_lines',
                'coa_table' => 'triata_acc_chart_of_accounts',
                'fk_journal' => 'triata_acc_journal_id',
                'fk_coa' => 'triata_acc_chart_of_account_id',
                'fk_coa_code' => 'triata_acc_chart_of_account_code',
            ],
        ];

        $selected = match ($target) {
            'artama' => ['artama' => $configs['artama']],
            'triata' => ['triata' => $configs['triata']],
            'all' => $configs,
            default => null,
        };

        if ($selected === null) {
            $this->error("Opsi --company tidak valid: {$target}. Gunakan all, artama, atau triata.");

            return self::FAILURE;
        }

        $hasDiscrepancy = false;

        foreach ($selected as $prefix => $cfg) {
            $company = Company::query()
                ->where('legacy_prefix', $prefix)
                ->orWhere('code', strtoupper($prefix))
                ->first();

            if (! $company) {
                $this->warn("Perusahaan prefix '{$prefix}' belum terdaftar di master_companies.");

                continue;
            }

            $coaLookup = ChartOfAccount::query()
                ->where('company_id', $company->id)
                ->where('legacy_source', $cfg['coa_table'])
                ->get(['id', 'legacy_id', 'code']);

            if ($coaLookup->isEmpty()) {
                $this->error("COA {$company->code} belum disync. Jalankan `php artisan legacy:sync-coa --company={$prefix}` terlebih dahulu.");

                return self::FAILURE;
            }

            $coaIdMap = [];
            $coaCodeMap = [];
            foreach ($coaLookup as $coa) {
                if ($coa->legacy_id !== null) {
                    $coaIdMap[(int) $coa->legacy_id] = (int) $coa->id;
                    $coaCodeMap[(int) $coa->legacy_id] = (string) $coa->code;
                }
            }

            $this->info("Menyinkronkan jurnal {$company->name} ({$company->code}) dari {$cfg['journal_table']}...");

            $legacyJournals = DB::connection('mysql_legacy')
                ->table($cfg['journal_table'])
                ->orderBy('id')
                ->get();

            $legacyLines = DB::connection('mysql_legacy')
                ->table($cfg['line_table'])
                ->orderBy('id')
                ->get();

            $validJournalIds = [];
            foreach ($legacyJournals as $j) {
                $validJournalIds[(int) $j->id] = true;
            }

            $linesByLegacyJournal = [];
            $orphanJournalLinesCount = 0;
            $unmappedCoaLinesCount = 0;
            $unmappedCoaNet = '0.00';
            $legacyValidDebit = '0.00';
            $legacyValidCredit = '0.00';

            foreach ($legacyLines as $line) {
                $ljId = (int) ($line->{$cfg['fk_journal']} ?? 0);
                if (! isset($validJournalIds[$ljId])) {
                    $orphanJournalLinesCount++;

                    continue;
                }

                $d = $coaService->normalizeDecimal($line->debet ?? 0);
                $c = $coaService->normalizeDecimal($line->credit ?? 0);
                $legacyValidDebit = bcadd($legacyValidDebit, $d, 2);
                $legacyValidCredit = bcadd($legacyValidCredit, $c, 2);

                $legacyCoaId = $line->{$cfg['fk_coa']} !== null ? (int) $line->{$cfg['fk_coa']} : null;
                $mappedCoaId = ($legacyCoaId !== null && isset($coaIdMap[$legacyCoaId])) ? $coaIdMap[$legacyCoaId] : null;
                if ($mappedCoaId === null) {
                    $unmappedCoaLinesCount++;
                    $unmappedCoaNet = bcadd($unmappedCoaNet, bcsub($d, $c, 2), 2);
                }

                $linesByLegacyJournal[$ljId][] = [
                    'legacy_id' => (int) $line->id,
                    'coa_id' => $mappedCoaId,
                    'coa_code_snapshot' => ($legacyCoaId !== null && isset($coaCodeMap[$legacyCoaId]))
                        ? $coaCodeMap[$legacyCoaId]
                        : ($line->{$cfg['fk_coa_code']} ? trim((string) $line->{$cfg['fk_coa_code']}) : null),
                    'line_no' => max(1, (int) ($line->position ?? 0)),
                    'ledger_dc' => $line->ledger_dc ? strtoupper(substr(trim((string) $line->ledger_dc), 0, 1)) : (bccomp($d, '0.00', 2) > 0 ? 'D' : 'C'),
                    'description' => $line->name !== null ? mb_substr(trim((string) $line->name), 0, 255) : null,
                    'debit' => $d,
                    'credit' => $c,
                    'created_at' => $this->normalizeTimestamp($line->created ?? null),
                    'updated_at' => $this->normalizeTimestamp($line->modified ?? $line->created ?? null),
                ];
            }

            $now = now()->format('Y-m-d H:i:s');
            $headerRows = [];
            $unbalancedSummary = [];
            $draftCount = 0;
            $postingCount = 0;

            foreach ($legacyJournals as $j) {
                $ljId = (int) $j->id;
                $jLines = $linesByLegacyJournal[$ljId] ?? [];

                $sumD = '0.00';
                $sumC = '0.00';
                foreach ($jLines as $l) {
                    $sumD = bcadd($sumD, $l['debit'], 2);
                    $sumC = bcadd($sumC, $l['credit'], 2);
                }

                $isBalanced = bccomp($sumD, $sumC, 2) === 0;
                $status = strtolower(trim((string) ($j->status ?? 'draft')));
                if (! in_array($status, ['draft', 'posting', 'closing'], true)) {
                    $status = 'draft';
                }

                if ($status === 'draft') {
                    $draftCount++;
                } elseif ($status === 'posting') {
                    $postingCount++;
                }

                if (! $isBalanced) {
                    $unbalancedSummary[] = sprintf(
                        '%s (%s, %s): D=%s, K=%s, selisih=%s',
                        (string) ($j->code ?? '#'.$ljId),
                        (string) ($j->date ?? '-'),
                        (string) ($j->journal_type ?? '-'),
                        $sumD,
                        $sumC,
                        bcsub($sumD, $sumC, 2)
                    );
                }

                $journalDate = $this->normalizeDate($j->date ?? null) ?? '2026-01-01';
                $postingDate = $this->normalizeDate($j->date_posting ?? null);

                $headerRows[] = [
                    'company_id' => $company->id,
                    'branch_id' => null,
                    'journal_no' => mb_substr(trim((string) ($j->code ?: "LEGACY-{$ljId}")), 0, 60),
                    'code_revision' => $j->code_revision !== null ? mb_substr(trim((string) $j->code_revision), 0, 255) : null,
                    'journal_type' => mb_substr(trim((string) ($j->journal_type ?: 'Memorial')), 0, 60),
                    'journal_date' => $journalDate,
                    'posting_date' => $postingDate,
                    'status' => $status,
                    'source_module' => $j->came_from !== null ? mb_substr(trim((string) $j->came_from), 0, 60) : 'legacy_import',
                    'reference_no' => $j->no_ref !== null ? mb_substr(trim((string) $j->no_ref), 0, 100) : null,
                    'subject' => $j->subject !== null ? mb_substr(trim((string) $j->subject), 0, 255) : null,
                    'partner_name' => $j->recipient_payer_name !== null ? mb_substr(trim((string) $j->recipient_payer_name), 0, 255) : null,
                    'tax_flag' => $j->tax !== null ? mb_substr(trim((string) $j->tax), 0, 10) : null,
                    'description' => $j->description !== null ? trim((string) $j->description) : null,
                    'total_debit' => $sumD,
                    'total_credit' => $sumC,
                    'is_balanced' => $isBalanced,
                    'legacy_source' => $cfg['journal_table'],
                    'legacy_id' => $ljId,
                    'created_by' => null,
                    'updated_by' => null,
                    'created_at' => $this->normalizeTimestamp($j->created ?? null) ?? $now,
                    'updated_at' => $this->normalizeTimestamp($j->modified ?? $j->created ?? null) ?? $now,
                ];
            }

            DB::transaction(function () use ($company, $cfg, $fresh, $headerRows, $linesByLegacyJournal, $now): void {
                if ($fresh) {
                    DB::table('acc_journal_lines')
                        ->where('company_id', $company->id)
                        ->where('legacy_source', $cfg['line_table'])
                        ->delete();

                    DB::table('acc_journals')
                        ->where('company_id', $company->id)
                        ->where('legacy_source', $cfg['journal_table'])
                        ->delete();
                }

                foreach (array_chunk($headerRows, 500) as $chunk) {
                    DB::table('acc_journals')->upsert(
                        $chunk,
                        ['company_id', 'legacy_source', 'legacy_id'],
                        [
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
                            'updated_at',
                        ]
                    );
                }

                $journalIdMap = DB::table('acc_journals')
                    ->where('company_id', $company->id)
                    ->where('legacy_source', $cfg['journal_table'])
                    ->pluck('id', 'legacy_id')
                    ->all();

                $lineBatch = [];
                foreach ($linesByLegacyJournal as $legacyJournalId => $lines) {
                    $newJournalId = $journalIdMap[$legacyJournalId] ?? null;
                    if (! $newJournalId) {
                        continue;
                    }

                    $seq = 1;
                    foreach ($lines as $line) {
                        $lineBatch[] = [
                            'journal_id' => (int) $newJournalId,
                            'company_id' => $company->id,
                            'branch_id' => null,
                            'coa_id' => $line['coa_id'],
                            'coa_code_snapshot' => $line['coa_code_snapshot'],
                            'line_no' => $line['line_no'] > 0 ? $line['line_no'] : $seq,
                            'ledger_dc' => $line['ledger_dc'],
                            'description' => $line['description'],
                            'debit' => $line['debit'],
                            'credit' => $line['credit'],
                            'legacy_source' => $cfg['line_table'],
                            'legacy_id' => $line['legacy_id'],
                            'created_at' => $line['created_at'] ?? $now,
                            'updated_at' => $line['updated_at'] ?? $now,
                        ];
                        $seq++;

                        if (count($lineBatch) >= 1000) {
                            $this->upsertLinesChunk($lineBatch);
                            $lineBatch = [];
                        }
                    }
                }

                if (! empty($lineBatch)) {
                    $this->upsertLinesChunk($lineBatch);
                }
            });

            $kitaHeaderCount = DB::table('acc_journals')
                ->where('company_id', $company->id)
                ->where('legacy_source', $cfg['journal_table'])
                ->count();

            $kitaLineAgg = DB::table('acc_journal_lines')
                ->where('company_id', $company->id)
                ->where('legacy_source', $cfg['line_table'])
                ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(debit), 0) as sum_d, COALESCE(SUM(credit), 0) as sum_c')
                ->first();

            $kitaSumD = $coaService->normalizeDecimal($kitaLineAgg->sum_d ?? 0);
            $kitaSumC = $coaService->normalizeDecimal($kitaLineAgg->sum_c ?? 0);
            $diffD = bcsub($kitaSumD, $legacyValidDebit, 2);
            $diffC = bcsub($kitaSumC, $legacyValidCredit, 2);

            $this->table(
                ['Metrik', 'Legacy Valid Header', 'KITA (triatama_kita)', 'Selisih'],
                [
                    ['Total Header Jurnal', (string) $legacyJournals->count(), (string) $kitaHeaderCount, (string) ($kitaHeaderCount - $legacyJournals->count())],
                    ['Total Baris Jurnal', (string) ($legacyLines->count() - $orphanJournalLinesCount), (string) ($kitaLineAgg->cnt ?? 0), (string) (($kitaLineAgg->cnt ?? 0) - ($legacyLines->count() - $orphanJournalLinesCount))],
                    ['Total Debit', $legacyValidDebit, $kitaSumD, $diffD],
                    ['Total Kredit', $legacyValidCredit, $kitaSumC, $diffC],
                    ['Status (Posting / Draft)', "{$postingCount} / {$draftCount}", "{$postingCount} / {$draftCount}", '-'],
                ]
            );

            if (bccomp($diffD, '0.00', 2) !== 0 || bccomp($diffC, '0.00', 2) !== 0) {
                $this->error("Ditemukan selisih sinkronisasi jurnal pada {$company->code}!");
                $hasDiscrepancy = true;
            }

            if ($orphanJournalLinesCount > 0 || $unmappedCoaLinesCount > 0 || ! empty($unbalancedSummary)) {
                $this->warn("Catatan Anomali Legacy {$company->code} (tetap dicatat agar transparan di Diagnostik Neraca):");
                if ($orphanJournalLinesCount > 0) {
                    $this->line("  - {$orphanJournalLinesCount} baris yatim tanpa header jurnal dilewati (sama seperti LEFT JOIN di acc).");
                }
                if ($unmappedCoaLinesCount > 0) {
                    $this->line("  - {$unmappedCoaLinesCount} baris memiliki coa_id = NULL / tidak terdaftar (net D-K: {$unmappedCoaNet}).");
                }
                foreach ($unbalancedSummary as $item) {
                    $this->line("  - Jurnal tidak balance: {$item}");
                }
            }
        }

        return $hasDiscrepancy ? self::FAILURE : self::SUCCESS;
    }

    /**
     * @param  list<array<string, mixed>>  $chunk
     */
    private function upsertLinesChunk(array $chunk): void
    {
        DB::table('acc_journal_lines')->upsert(
            $chunk,
            ['company_id', 'legacy_source', 'legacy_id'],
            [
                'journal_id',
                'coa_id',
                'coa_code_snapshot',
                'line_no',
                'ledger_dc',
                'description',
                'debit',
                'credit',
                'updated_at',
            ]
        );
    }

    private function normalizeDate(?string $value): ?string
    {
        if (! $value) {
            return null;
        }
        $trimmed = trim($value);
        if ($trimmed === '' || str_starts_with($trimmed, '0000-00-00')) {
            return null;
        }

        return substr($trimmed, 0, 10);
    }

    private function normalizeTimestamp(?string $value): ?string
    {
        if (! $value) {
            return null;
        }
        $trimmed = trim($value);
        if ($trimmed === '' || str_starts_with($trimmed, '0000-00-00')) {
            return null;
        }

        return substr($trimmed, 0, 19);
    }
}
