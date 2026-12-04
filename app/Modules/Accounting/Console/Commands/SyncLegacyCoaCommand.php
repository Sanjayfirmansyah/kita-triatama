<?php

namespace Modules\Accounting\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Accounting\Services\CoaService;
use Modules\Accounting\Support\CoaCatalog;
use Modules\Master\Models\Company;

class SyncLegacyCoaCommand extends Command
{
    protected $signature = 'legacy:sync-coa
        {--company=all : Target entitas (all, artama, atau triata)}
        {--fresh : Hapus data COA legacy PT target sebelum sync ulang}';

    protected $description = 'Sinkronisasi idempotent master COA & Saldo Awal dari database legacy u1257849_triatama ke acc_chart_of_accounts';

    public function handle(CoaService $coaService): int
    {
        $target = strtolower((string) $this->option('company'));
        $fresh = (bool) $this->option('fresh');

        $targets = match ($target) {
            'artama' => ['artama' => 'artama_acc_chart_of_accounts'],
            'triata' => ['triata' => 'triata_acc_chart_of_accounts'],
            'all' => [
                'artama' => 'artama_acc_chart_of_accounts',
                'triata' => 'triata_acc_chart_of_accounts',
            ],
            default => null,
        };

        if ($targets === null) {
            $this->error("Opsi --company tidak valid: {$target}. Gunakan all, artama, atau triata.");

            return self::FAILURE;
        }

        $hasDiscrepancy = false;

        foreach ($targets as $prefix => $legacyTable) {
            $company = Company::query()
                ->where('legacy_prefix', $prefix)
                ->orWhere('code', strtoupper($prefix))
                ->first();

            if (! $company) {
                $this->warn("Perusahaan dengan prefix '{$prefix}' belum ada di master_companies. Lewati.");

                continue;
            }

            $this->info("Menyinkronkan COA {$company->name} ({$company->code}) dari {$legacyTable}...");

            $legacyRows = DB::connection('mysql_legacy')
                ->table($legacyTable)
                ->orderBy('lft')
                ->orderBy('id')
                ->get();

            if ($legacyRows->isEmpty()) {
                $this->warn("Tabel legacy {$legacyTable} kosong.");

                continue;
            }

            $legacyDebitSum = '0.00';
            $legacyCreditSum = '0.00';
            $anomalies = [];
            $codeCounts = [];

            foreach ($legacyRows as $row) {
                $codeKey = trim((string) $row->code);
                $codeCounts[$codeKey] = ($codeCounts[$codeKey] ?? 0) + 1;

                if ((int) $row->level === 5) {
                    $d = $coaService->normalizeDecimal($row->beginning_balance_debet ?? 0);
                    $c = $coaService->normalizeDecimal($row->beginning_balance_credit ?? 0);
                    $legacyDebitSum = bcadd($legacyDebitSum, $d, 2);
                    $legacyCreditSum = bcadd($legacyCreditSum, $c, 2);
                }

                if ((string) $row->journal_type === 'beban_administrasi_umum' && (string) $row->groups === 'neraca') {
                    $anomalies[] = "COA {$row->code} ({$row->name}) memiliki journal_type=beban_administrasi_umum tetapi groups=neraca";
                }
                if ((string) $row->journal_type === 'ekuitas' && strtoupper((string) $row->normal_balance) === 'D' && bccomp($coaService->normalizeDecimal($row->beginning_balance_credit ?? 0), '0.00', 2) > 0) {
                    $anomalies[] = "COA {$row->code} ({$row->name}) memiliki normal_balance=D padahal bersaldo awal Kredit";
                }
            }

            foreach ($codeCounts as $dupCode => $cnt) {
                if ($cnt > 1) {
                    $anomalies[] = "Kode COA duplikat di legacy: {$dupCode} ({$cnt} baris)";
                }
            }

            ChartOfAccount::withoutEvents(function () use ($company, $legacyTable, $legacyRows, $fresh, $coaService): void {
                DB::transaction(function () use ($company, $legacyTable, $legacyRows, $fresh, $coaService): void {
                    if ($fresh) {
                        ChartOfAccount::query()
                            ->where('company_id', $company->id)
                            ->where('legacy_source', $legacyTable)
                            ->delete();
                    }

                    $sortCounters = [];
                    $legacyIdMap = [];
                    $parentLegacyLinks = [];

                    // Pass 1: Upsert seluruh baris COA dan kumpulkan mapping legacy_id -> new_id
                    foreach ($legacyRows as $row) {
                        $legacyParentId = (int) ($row->parent_id ?? 0);
                        $sortCounters[$legacyParentId] = ($sortCounters[$legacyParentId] ?? 0) + 10;

                        $level = max(1, min(5, (int) ($row->level ?? 1)));
                        $journalType = trim((string) ($row->journal_type ?? ''));
                        $normalBalance = strtoupper(trim((string) ($row->normal_balance ?? 'D')));
                        if (! in_array($normalBalance, ['D', 'C'], true)) {
                            $normalBalance = 'D';
                        }

                        $group = trim((string) ($row->groups ?? 'neraca'));
                        if (! in_array($group, ['neraca', 'laba-rugi'], true)) {
                            $group = 'neraca';
                        }

                        $bbDate = null;
                        if (! empty($row->beginning_balance_date) && $row->beginning_balance_date !== '0000-00-00') {
                            $bbDate = substr((string) $row->beginning_balance_date, 0, 10);
                        }

                        $coa = ChartOfAccount::query()->updateOrCreate(
                            [
                                'company_id' => $company->id,
                                'legacy_source' => $legacyTable,
                                'legacy_id' => (int) $row->id,
                            ],
                            [
                                'branch_id' => null,
                                'lft' => (int) ($row->lft ?? 0),
                                'rght' => (int) ($row->rght ?? 0),
                                'sort_order' => $sortCounters[$legacyParentId],
                                'level' => $level,
                                'code' => trim((string) $row->code),
                                'parent_account' => $row->parent_account !== null && trim((string) $row->parent_account) !== '' ? trim((string) $row->parent_account) : null,
                                'header_account' => $row->header_account !== null ? trim((string) $row->header_account) : null,
                                'sub_header_account' => $row->sub_header_account !== null ? trim((string) $row->sub_header_account) : null,
                                'name' => trim((string) $row->name),
                                'journal_type' => $journalType,
                                'normal_balance' => $normalBalance,
                                'groups' => $group,
                                'is_contra' => CoaCatalog::detectContraAccount($journalType, $normalBalance),
                                'is_postable' => $level === 5 || strtolower(trim((string) ($row->transaction ?? ''))) === 'y',
                                'beginning_balance_debit' => $coaService->normalizeDecimal($row->beginning_balance_debet ?? 0),
                                'beginning_balance_credit' => $coaService->normalizeDecimal($row->beginning_balance_credit ?? 0),
                                'beginning_balance_date' => $bbDate,
                                'description' => $row->description !== null && trim((string) $row->description) !== '' ? trim((string) $row->description) : null,
                                'is_active' => strtolower(trim((string) ($row->is_active ?? 'y'))) !== 'n',
                            ]
                        );

                        $legacyIdMap[(int) $row->id] = (int) $coa->id;
                        $parentLegacyLinks[(int) $coa->id] = $legacyParentId;
                    }

                    // Pass 2: Hubungkan parent_id ke ID internal KITA
                    foreach ($parentLegacyLinks as $newId => $legacyParentId) {
                        $mappedParentId = $legacyParentId > 0 ? ($legacyIdMap[$legacyParentId] ?? null) : null;
                        DB::table('acc_chart_of_accounts')
                            ->where('id', $newId)
                            ->update(['parent_id' => $mappedParentId]);
                    }
                });
            });

            $coaService->rebuildNestedSet($company->id);
            $summary = $coaService->getBeginningBalanceSummary($company->id);

            $diffLegacyDebit = bcsub($summary['total_debit'], $legacyDebitSum, 2);
            $diffLegacyCredit = bcsub($summary['total_credit'], $legacyCreditSum, 2);

            $this->table(
                ['Metrik', 'Legacy (u1257849_triatama)', 'KITA (triatama_kita)', 'Selisih'],
                [
                    ['Total Akun COA', (string) $legacyRows->count(), (string) $summary['total_accounts'], (string) ($summary['total_accounts'] - $legacyRows->count())],
                    ['Total Akun Lv 5', '-', (string) $summary['total_level5'], '-'],
                    ['Saldo Awal Debet', $legacyDebitSum, $summary['total_debit'], $diffLegacyDebit],
                    ['Saldo Awal Kredit', $legacyCreditSum, $summary['total_credit'], $diffLegacyCredit],
                    ['Balance (D - K)', bcsub($legacyDebitSum, $legacyCreditSum, 2), $summary['difference'], $summary['is_balanced'] ? 'BALANCE (0.00)' : 'TIDAK BALANCE'],
                ]
            );

            if (bccomp($diffLegacyDebit, '0.00', 2) !== 0 || bccomp($diffLegacyCredit, '0.00', 2) !== 0) {
                $this->error("Ditemukan selisih rekonsiliasi pada {$company->code}!");
                $hasDiscrepancy = true;
            }

            if (! empty($anomalies)) {
                $this->warn("Anomali legacy terdeteksi pada {$company->code} (tetap dipertahankan untuk audit):");
                foreach ($anomalies as $item) {
                    $this->line("  - {$item}");
                }
            }
        }

        return $hasDiscrepancy ? self::FAILURE : self::SUCCESS;
    }
}
