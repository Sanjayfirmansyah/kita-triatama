<?php

namespace Modules\Accounting\Services;

use Illuminate\Support\Facades\DB;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Accounting\Models\Journal;
use Modules\Accounting\Support\CoaCatalog;

class NeracaReportService
{
    public function __construct(
        private readonly CoaService $coaService,
    ) {}

    public function getLatestJournalDate(int $companyId): ?string
    {
        $maxDate = Journal::query()
            ->where('company_id', $companyId)
            ->max('journal_date');

        return $maxDate ? substr((string) $maxDate, 0, 10) : null;
    }

    /**
     * Laporan Neraca (%) — Aktiva vs Kewajiban & Ekuitas (termasuk Laba/Rugi Berjalan YTD & Tahun Lalu Belum Ditutup).
     *
     * @return array<string, mixed>
     */
    public function getBalanceSheet(int $companyId, string $asOfDate, bool $includeDraft = false): array
    {
        $statuses = $this->resolveStatuses($includeDraft);
        $yearStart = substr($asOfDate, 0, 4).'-01-01';

        $coas = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->whereIn('level', [4, 5])
            ->orderBy('lft')
            ->orderBy('code')
            ->orderBy('id')
            ->get([
                'id',
                'parent_id',
                'level',
                'code',
                'name',
                'journal_type',
                'normal_balance',
                'groups',
                'is_contra',
                'beginning_balance_debit',
                'beginning_balance_credit',
            ]);

        $level4Map = [];
        $level5Accounts = [];

        foreach ($coas as $coa) {
            if ((int) $coa->level === 4) {
                $level4Map[(int) $coa->id] = [
                    'id' => (int) $coa->id,
                    'code' => (string) $coa->code,
                    'name' => (string) $coa->name,
                    'journal_type' => (string) $coa->journal_type,
                ];
            } elseif ((int) $coa->level === 5) {
                $level5Accounts[] = $coa;
            }
        }

        // 1. Mutasi kumulatif s/d $asOfDate untuk semua akun Neraca
        $cumulativeMap = $this->aggregateJournalLines($companyId, null, $asOfDate, $statuses);

        // 2. Mutasi YTD tahun berjalan ($yearStart .. $asOfDate) untuk Laba/Rugi Berjalan
        $ytdMap = $this->aggregateJournalLines($companyId, $yearStart, $asOfDate, $statuses);

        // 3. Mutasi P&L sebelum tahun berjalan (< $yearStart) untuk Laba/Rugi Tahun Lalu Belum Ditutup
        $priorYearMap = $this->aggregateJournalLinesBefore($companyId, $yearStart, $statuses);

        // Kelompokkan akun Neraca per section & Level 4 parent
        $sectionBuckets = [
            'aset_lancar' => [],
            'aset_tidak_lancar' => [],
            'kewajiban_lancar' => [],
            'kewajiban_tidak_lancar' => [],
            'ekuitas' => [],
        ];

        // Akumulasi 8 komponen L/R Berjalan YTD dan L/R Tahun Lalu
        $plYtd = [
            'pendapatan' => '0.00',
            'retur_pendapatan' => '0.00',
            'potongan_pendapatan' => '0.00',
            'beban_pokok_pendapatan' => '0.00',
            'beban_pendapatan' => '0.00',
            'beban_administrasi_umum' => '0.00',
            'pendapatan_non_operasional' => '0.00',
            'beban_non_operasional' => '0.00',
        ];
        $priorYearPlNet = '0.00';

        foreach ($level5Accounts as $coa) {
            $coaId = (int) $coa->id;
            $journalType = (string) $coa->journal_type;
            $section = CoaCatalog::balanceSheetSection($journalType);

            if ($section !== null) {
                $bbDebit = $this->coaService->normalizeDecimal($coa->beginning_balance_debit);
                $bbCredit = $this->coaService->normalizeDecimal($coa->beginning_balance_credit);
                $mutDebit = $cumulativeMap[$coaId]['debit'] ?? '0.00';
                $mutCredit = $cumulativeMap[$coaId]['credit'] ?? '0.00';

                $isAsset = in_array($section, ['aset_lancar', 'aset_tidak_lancar'], true);

                if ($isAsset) {
                    // Aktiva: (BB_D - BB_C) + (Mut_D - Mut_C). Akun kontra otomatis bernilai negatif.
                    $bbNet = bcsub($bbDebit, $bbCredit, 2);
                    $mutNet = bcsub($mutDebit, $mutCredit, 2);
                } else {
                    // Pasiva & Ekuitas: (BB_C - BB_D) + (Mut_C - Mut_D).
                    $bbNet = bcsub($bbCredit, $bbDebit, 2);
                    $mutNet = bcsub($mutCredit, $mutDebit, 2);
                }

                $balance = bcadd($bbNet, $mutNet, 2);
                if (bccomp($balance, '0.00', 2) === 0) {
                    continue;
                }

                $parentId = (int) ($coa->parent_id ?? 0);
                $parentInfo = $level4Map[$parentId] ?? [
                    'id' => 0,
                    'code' => substr((string) $coa->code, 0, 9).'.0000',
                    'name' => CoaCatalog::journalTypeLabel($journalType),
                    'journal_type' => $journalType,
                ];

                $groupKey = $parentInfo['id'] > 0 ? 'L4_'.$parentInfo['id'] : 'JT_'.$journalType;

                if (! isset($sectionBuckets[$section][$groupKey])) {
                    $sectionBuckets[$section][$groupKey] = [
                        'key' => $groupKey,
                        'parent_id' => $parentInfo['id'],
                        'code' => $parentInfo['code'],
                        'name' => $parentInfo['name'],
                        'journal_type' => $journalType,
                        'journal_type_label' => CoaCatalog::journalTypeLabel($journalType),
                        'subtotal' => '0.00',
                        'percent' => 0.0,
                        'accounts' => [],
                    ];
                }

                $sectionBuckets[$section][$groupKey]['accounts'][] = [
                    'id' => $coaId,
                    'code' => (string) $coa->code,
                    'name' => (string) $coa->name,
                    'journal_type' => $journalType,
                    'normal_balance' => (string) $coa->normal_balance,
                    'is_contra' => (bool) $coa->is_contra,
                    'beginning_balance' => $bbNet,
                    'mutation' => $mutNet,
                    'amount' => $balance,
                    'percent' => 0.0,
                ];

                $sectionBuckets[$section][$groupKey]['subtotal'] = bcadd(
                    $sectionBuckets[$section][$groupKey]['subtotal'],
                    $balance,
                    2
                );

                continue;
            }

            if (CoaCatalog::isIncomeStatementType($journalType)) {
                $ytdD = $ytdMap[$coaId]['debit'] ?? '0.00';
                $ytdC = $ytdMap[$coaId]['credit'] ?? '0.00';

                if (in_array($journalType, ['pendapatan', 'pendapatan_non_operasional'], true)) {
                    $plYtd[$journalType] = bcadd($plYtd[$journalType], bcsub($ytdC, $ytdD, 2), 2);
                } else {
                    // Seluruh beban, retur, dan potongan menggunakan D - C (memperbaiki bug 'debet' & tanda di acc)
                    $plYtd[$journalType] = bcadd($plYtd[$journalType], bcsub($ytdD, $ytdC, 2), 2);
                }

                // Akumulasi P&L tahun lalu (< $yearStart) yang belum di-closing
                $priorD = $priorYearMap[$coaId]['debit'] ?? '0.00';
                $priorC = $priorYearMap[$coaId]['credit'] ?? '0.00';
                $priorYearPlNet = bcadd($priorYearPlNet, bcsub($priorC, $priorD, 2), 2);
            }
        }

        // Cascade Laba/Rugi Berjalan YTD
        $pendapatanBersih = bcsub(
            $plYtd['pendapatan'],
            bcadd($plYtd['retur_pendapatan'], $plYtd['potongan_pendapatan'], 2),
            2
        );
        $labaKotor = bcsub($pendapatanBersih, $plYtd['beban_pokok_pendapatan'], 2);
        $labaOperasional = bcsub(
            $labaKotor,
            bcadd($plYtd['beban_pendapatan'], $plYtd['beban_administrasi_umum'], 2),
            2
        );
        $labaRugiBerjalan = bcsub(
            bcadd($labaOperasional, $plYtd['pendapatan_non_operasional'], 2),
            $plYtd['beban_non_operasional'],
            2
        );

        // Hitung subtotal tiap section
        $totalAsetLancar = $this->sumSectionGroups($sectionBuckets['aset_lancar']);
        $totalAsetTidakLancar = $this->sumSectionGroups($sectionBuckets['aset_tidak_lancar']);
        $totalAktiva = bcadd($totalAsetLancar, $totalAsetTidakLancar, 2);

        $totalKewajibanLancar = $this->sumSectionGroups($sectionBuckets['kewajiban_lancar']);
        $totalKewajibanTidakLancar = $this->sumSectionGroups($sectionBuckets['kewajiban_tidak_lancar']);
        $totalKewajiban = bcadd($totalKewajibanLancar, $totalKewajibanTidakLancar, 2);

        $totalEkuitasCoa = $this->sumSectionGroups($sectionBuckets['ekuitas']);
        $totalEkuitas = bcadd(bcadd($totalEkuitasCoa, $priorYearPlNet, 2), $labaRugiBerjalan, 2);
        $totalPasiva = bcadd($totalKewajiban, $totalEkuitas, 2);

        $difference = bcsub($totalAktiva, $totalPasiva, 2);
        $isBalanced = bccomp($difference, '0.00', 2) === 0;

        // Lengkapi kolom persentase (%) terhadap Total Aktiva (kiri) dan Total Pasiva (kanan)
        $asetLancarGroups = $this->attachPercentages($sectionBuckets['aset_lancar'], $totalAktiva);
        $asetTidakLancarGroups = $this->attachPercentages($sectionBuckets['aset_tidak_lancar'], $totalAktiva);
        $kewajibanLancarGroups = $this->attachPercentages($sectionBuckets['kewajiban_lancar'], $totalPasiva);
        $kewajibanTidakLancarGroups = $this->attachPercentages($sectionBuckets['kewajiban_tidak_lancar'], $totalPasiva);
        $ekuitasGroups = $this->attachPercentages($sectionBuckets['ekuitas'], $totalPasiva);

        $diagnostics = $this->buildDiagnostics($companyId, null, $asOfDate, $statuses, $priorYearPlNet);

        return [
            'as_of' => $asOfDate,
            'year_start' => $yearStart,
            'include_draft' => $includeDraft,
            'aktiva' => [
                'aset_lancar' => [
                    'groups' => $asetLancarGroups,
                    'total' => $totalAsetLancar,
                    'percent' => $this->calcPercent($totalAsetLancar, $totalAktiva),
                ],
                'aset_tidak_lancar' => [
                    'groups' => $asetTidakLancarGroups,
                    'total' => $totalAsetTidakLancar,
                    'percent' => $this->calcPercent($totalAsetTidakLancar, $totalAktiva),
                ],
                'total' => $totalAktiva,
            ],
            'pasiva' => [
                'kewajiban_lancar' => [
                    'groups' => $kewajibanLancarGroups,
                    'total' => $totalKewajibanLancar,
                    'percent' => $this->calcPercent($totalKewajibanLancar, $totalPasiva),
                ],
                'kewajiban_tidak_lancar' => [
                    'groups' => $kewajibanTidakLancarGroups,
                    'total' => $totalKewajibanTidakLancar,
                    'percent' => $this->calcPercent($totalKewajibanTidakLancar, $totalPasiva),
                ],
                'total_kewajiban' => $totalKewajiban,
                'ekuitas' => [
                    'groups' => $ekuitasGroups,
                    'total_coa' => $totalEkuitasCoa,
                    'laba_rugi_tahun_lalu' => $priorYearPlNet,
                    'laba_rugi_tahun_lalu_percent' => $this->calcPercent($priorYearPlNet, $totalPasiva),
                    'laba_rugi_berjalan' => $labaRugiBerjalan,
                    'laba_rugi_berjalan_percent' => $this->calcPercent($labaRugiBerjalan, $totalPasiva),
                    'total' => $totalEkuitas,
                    'percent' => $this->calcPercent($totalEkuitas, $totalPasiva),
                ],
                'total' => $totalPasiva,
            ],
            'pl_breakdown' => [
                ...$plYtd,
                'pendapatan_bersih' => $pendapatanBersih,
                'laba_kotor' => $labaKotor,
                'laba_operasional' => $labaOperasional,
                'laba_rugi_berjalan' => $labaRugiBerjalan,
            ],
            'summary' => [
                'total_aktiva' => $totalAktiva,
                'total_kewajiban' => $totalKewajiban,
                'total_ekuitas' => $totalEkuitas,
                'total_pasiva' => $totalPasiva,
                'difference' => $difference,
                'is_balanced' => $isBalanced,
            ],
            'diagnostics' => $diagnostics,
        ];
    }

    /**
     * Laporan Neraca Saldo (Trial Balance) per tanggal.
     *
     * @return array<string, mixed>
     */
    public function getTrialBalance(
        int $companyId,
        string $asOfDate,
        bool $includeDraft = false,
        bool $onlyActive = true
    ): array {
        $statuses = $this->resolveStatuses($includeDraft);

        $coas = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->where('level', 5)
            ->orderBy('lft')
            ->orderBy('code')
            ->orderBy('id')
            ->get([
                'id',
                'code',
                'name',
                'journal_type',
                'normal_balance',
                'groups',
                'is_contra',
                'beginning_balance_debit',
                'beginning_balance_credit',
            ]);

        $regularMap = $this->aggregateJournalLines($companyId, null, $asOfDate, $statuses, 'exclude_adjustment');
        $adjMap = $this->aggregateJournalLines($companyId, null, $asOfDate, $statuses, 'only_adjustment');

        $rows = [];
        $totals = [
            'bb_debit' => '0.00',
            'bb_credit' => '0.00',
            'bb_signed' => '0.00',
            'mutasi_debit' => '0.00',
            'mutasi_credit' => '0.00',
            'adj_debit' => '0.00',
            'adj_credit' => '0.00',
            'total_mutasi_debit' => '0.00',
            'total_mutasi_credit' => '0.00',
            'ending_debit' => '0.00',
            'ending_credit' => '0.00',
            'ending_signed' => '0.00',
        ];

        foreach ($coas as $coa) {
            $coaId = (int) $coa->id;
            $bbD = $this->coaService->normalizeDecimal($coa->beginning_balance_debit);
            $bbC = $this->coaService->normalizeDecimal($coa->beginning_balance_credit);
            $bbSigned = bcsub($bbD, $bbC, 2);

            $mutD = $regularMap[$coaId]['debit'] ?? '0.00';
            $mutC = $regularMap[$coaId]['credit'] ?? '0.00';
            $adjD = $adjMap[$coaId]['debit'] ?? '0.00';
            $adjC = $adjMap[$coaId]['credit'] ?? '0.00';

            $totalMutD = bcadd($mutD, $adjD, 2);
            $totalMutC = bcadd($mutC, $adjC, 2);
            $endingSigned = bcadd($bbSigned, bcsub($totalMutD, $totalMutC, 2), 2);

            $endingD = bccomp($endingSigned, '0.00', 2) > 0 ? $endingSigned : '0.00';
            $endingC = bccomp($endingSigned, '0.00', 2) < 0 ? bcsub('0.00', $endingSigned, 2) : '0.00';

            $isAllZero = bccomp($bbD, '0.00', 2) === 0
                && bccomp($bbC, '0.00', 2) === 0
                && bccomp($mutD, '0.00', 2) === 0
                && bccomp($mutC, '0.00', 2) === 0
                && bccomp($adjD, '0.00', 2) === 0
                && bccomp($adjC, '0.00', 2) === 0;

            if ($onlyActive && $isAllZero) {
                continue;
            }

            $isPl = CoaCatalog::isIncomeStatementType((string) $coa->journal_type);

            $rows[] = [
                'id' => $coaId,
                'code' => (string) $coa->code,
                'name' => (string) $coa->name,
                'normal_balance' => (string) $coa->normal_balance,
                'groups' => $isPl ? 'laba-rugi' : 'neraca',
                'journal_type_label' => CoaCatalog::journalTypeLabel((string) $coa->journal_type),
                'is_contra' => (bool) $coa->is_contra,
                'bb_debit' => $bbD,
                'bb_credit' => $bbC,
                'bb_signed' => $bbSigned,
                'mutasi_debit' => $mutD,
                'mutasi_credit' => $mutC,
                'adj_debit' => $adjD,
                'adj_credit' => $adjC,
                'total_mutasi_debit' => $totalMutD,
                'total_mutasi_credit' => $totalMutC,
                'ending_debit' => $endingD,
                'ending_credit' => $endingC,
                'ending_signed' => $endingSigned,
            ];

            $totals['bb_debit'] = bcadd($totals['bb_debit'], $bbD, 2);
            $totals['bb_credit'] = bcadd($totals['bb_credit'], $bbC, 2);
            $totals['bb_signed'] = bcadd($totals['bb_signed'], $bbSigned, 2);
            $totals['mutasi_debit'] = bcadd($totals['mutasi_debit'], $mutD, 2);
            $totals['mutasi_credit'] = bcadd($totals['mutasi_credit'], $mutC, 2);
            $totals['adj_debit'] = bcadd($totals['adj_debit'], $adjD, 2);
            $totals['adj_credit'] = bcadd($totals['adj_credit'], $adjC, 2);
            $totals['total_mutasi_debit'] = bcadd($totals['total_mutasi_debit'], $totalMutD, 2);
            $totals['total_mutasi_credit'] = bcadd($totals['total_mutasi_credit'], $totalMutC, 2);
            $totals['ending_debit'] = bcadd($totals['ending_debit'], $endingD, 2);
            $totals['ending_credit'] = bcadd($totals['ending_credit'], $endingC, 2);
            $totals['ending_signed'] = bcadd($totals['ending_signed'], $endingSigned, 2);
        }

        $endingDiff = bcsub($totals['ending_debit'], $totals['ending_credit'], 2);
        $diagnostics = $this->buildDiagnostics($companyId, null, $asOfDate, $statuses);

        return [
            'as_of' => $asOfDate,
            'include_draft' => $includeDraft,
            'only_active' => $onlyActive,
            'total_level5_count' => $coas->count(),
            'displayed_count' => count($rows),
            'rows' => $rows,
            'totals' => [
                ...$totals,
                'ending_difference' => $endingDiff,
                'is_balanced' => bccomp($endingDiff, '0.00', 2) === 0,
            ],
            'diagnostics' => $diagnostics,
        ];
    }

    /**
     * Laporan Neraca Lajur (12-Column Worksheet) untuk rentang tanggal $dateFrom .. $dateEnd.
     *
     * @return array<string, mixed>
     */
    public function getWorksheet(
        int $companyId,
        string $dateFrom,
        string $dateEnd,
        bool $includeDraft = false,
        bool $onlyActive = true
    ): array {
        $statuses = $this->resolveStatuses($includeDraft);

        $coas = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->where('level', 5)
            ->orderBy('lft')
            ->orderBy('code')
            ->orderBy('id')
            ->get([
                'id',
                'code',
                'name',
                'journal_type',
                'normal_balance',
                'groups',
                'is_contra',
                'beginning_balance_debit',
                'beginning_balance_credit',
            ]);

        // 1. Mutasi sebelum $dateFrom (SEMUA jenis jurnal termasuk Adjustment sebelumnya)
        $priorMap = $this->aggregateJournalLinesBefore($companyId, $dateFrom, $statuses);
        // 2. Mutasi reguler pada periode [$dateFrom .. $dateEnd]
        $mutasiMap = $this->aggregateJournalLines($companyId, $dateFrom, $dateEnd, $statuses, 'exclude_adjustment');
        // 3. Penyesuaian pada periode [$dateFrom .. $dateEnd]
        $adjMap = $this->aggregateJournalLines($companyId, $dateFrom, $dateEnd, $statuses, 'only_adjustment');

        $rows = [];
        $subtotals = [
            'sa_debit' => '0.00',
            'sa_credit' => '0.00',
            'mutasi_debit' => '0.00',
            'mutasi_credit' => '0.00',
            'adj_debit' => '0.00',
            'adj_credit' => '0.00',
            'ending_debit' => '0.00',
            'ending_credit' => '0.00',
            'lr_debit' => '0.00',
            'lr_credit' => '0.00',
            'neraca_debit' => '0.00',
            'neraca_credit' => '0.00',
        ];

        foreach ($coas as $coa) {
            $coaId = (int) $coa->id;
            $bbD = $this->coaService->normalizeDecimal($coa->beginning_balance_debit);
            $bbC = $this->coaService->normalizeDecimal($coa->beginning_balance_credit);

            $priorD = $priorMap[$coaId]['debit'] ?? '0.00';
            $priorC = $priorMap[$coaId]['credit'] ?? '0.00';

            $saD = bcadd($bbD, $priorD, 2);
            $saC = bcadd($bbC, $priorC, 2);

            $mutD = $mutasiMap[$coaId]['debit'] ?? '0.00';
            $mutC = $mutasiMap[$coaId]['credit'] ?? '0.00';

            $adjD = $adjMap[$coaId]['debit'] ?? '0.00';
            $adjC = $adjMap[$coaId]['credit'] ?? '0.00';

            $totalD = bcadd(bcadd($saD, $mutD, 2), $adjD, 2);
            $totalC = bcadd(bcadd($saC, $mutC, 2), $adjC, 2);
            $endingSigned = bcsub($totalD, $totalC, 2);

            $endingD = bccomp($endingSigned, '0.00', 2) > 0 ? $endingSigned : '0.00';
            $endingC = bccomp($endingSigned, '0.00', 2) < 0 ? bcsub('0.00', $endingSigned, 2) : '0.00';

            $isAllZero = bccomp($saD, '0.00', 2) === 0
                && bccomp($saC, '0.00', 2) === 0
                && bccomp($mutD, '0.00', 2) === 0
                && bccomp($mutC, '0.00', 2) === 0
                && bccomp($adjD, '0.00', 2) === 0
                && bccomp($adjC, '0.00', 2) === 0;

            if ($onlyActive && $isAllZero) {
                continue;
            }

            // Route kolom Laba Rugi vs Neraca berdasarkan 8 journal_type L/R (anti anomali groups='neraca')
            $isIncomeStatement = CoaCatalog::isIncomeStatementType((string) $coa->journal_type);

            $lrD = $isIncomeStatement ? $endingD : '0.00';
            $lrC = $isIncomeStatement ? $endingC : '0.00';
            $neracaD = $isIncomeStatement ? '0.00' : $endingD;
            $neracaC = $isIncomeStatement ? '0.00' : $endingC;

            $rows[] = [
                'id' => $coaId,
                'code' => (string) $coa->code,
                'name' => (string) $coa->name,
                'normal_balance' => (string) $coa->normal_balance,
                'groups' => $isIncomeStatement ? 'laba-rugi' : 'neraca',
                'is_contra' => (bool) $coa->is_contra,
                'sa_debit' => $saD,
                'sa_credit' => $saC,
                'mutasi_debit' => $mutD,
                'mutasi_credit' => $mutC,
                'adj_debit' => $adjD,
                'adj_credit' => $adjC,
                'ending_debit' => $endingD,
                'ending_credit' => $endingC,
                'lr_debit' => $lrD,
                'lr_credit' => $lrC,
                'neraca_debit' => $neracaD,
                'neraca_credit' => $neracaC,
            ];

            $subtotals['sa_debit'] = bcadd($subtotals['sa_debit'], $saD, 2);
            $subtotals['sa_credit'] = bcadd($subtotals['sa_credit'], $saC, 2);
            $subtotals['mutasi_debit'] = bcadd($subtotals['mutasi_debit'], $mutD, 2);
            $subtotals['mutasi_credit'] = bcadd($subtotals['mutasi_credit'], $mutC, 2);
            $subtotals['adj_debit'] = bcadd($subtotals['adj_debit'], $adjD, 2);
            $subtotals['adj_credit'] = bcadd($subtotals['adj_credit'], $adjC, 2);
            $subtotals['ending_debit'] = bcadd($subtotals['ending_debit'], $endingD, 2);
            $subtotals['ending_credit'] = bcadd($subtotals['ending_credit'], $endingC, 2);
            $subtotals['lr_debit'] = bcadd($subtotals['lr_debit'], $lrD, 2);
            $subtotals['lr_credit'] = bcadd($subtotals['lr_credit'], $lrC, 2);
            $subtotals['neraca_debit'] = bcadd($subtotals['neraca_debit'], $neracaD, 2);
            $subtotals['neraca_credit'] = bcadd($subtotals['neraca_credit'], $neracaC, 2);
        }

        // Laba/Rugi Bersih standar akuntansi:
        // Di kolom Laba Rugi: Kredit - Debit (> 0 = Laba, taruh di sisi Debit untuk menyeimbangkan).
        // Di kolom Neraca:    Debit - Kredit (> 0 = Laba, taruh di sisi Kredit untuk menyeimbangkan).
        $lrNetIncome = bcsub($subtotals['lr_credit'], $subtotals['lr_debit'], 2);
        $neracaNetIncome = bcsub($subtotals['neraca_debit'], $subtotals['neraca_credit'], 2);

        $lrBalDebit = bccomp($lrNetIncome, '0.00', 2) > 0 ? $lrNetIncome : '0.00';
        $lrBalCredit = bccomp($lrNetIncome, '0.00', 2) < 0 ? bcsub('0.00', $lrNetIncome, 2) : '0.00';

        $neracaBalDebit = bccomp($neracaNetIncome, '0.00', 2) < 0 ? bcsub('0.00', $neracaNetIncome, 2) : '0.00';
        $neracaBalCredit = bccomp($neracaNetIncome, '0.00', 2) > 0 ? $neracaNetIncome : '0.00';

        $statusLabel = match (bccomp($lrNetIncome, '0.00', 2)) {
            1 => 'Laba Bersih',
            -1 => 'Rugi Bersih',
            default => 'Imbang',
        };

        $grandTotals = [
            'lr_debit' => bcadd($subtotals['lr_debit'], $lrBalDebit, 2),
            'lr_credit' => bcadd($subtotals['lr_credit'], $lrBalCredit, 2),
            'neraca_debit' => bcadd($subtotals['neraca_debit'], $neracaBalDebit, 2),
            'neraca_credit' => bcadd($subtotals['neraca_credit'], $neracaBalCredit, 2),
        ];

        $endingDiff = bcsub($subtotals['ending_debit'], $subtotals['ending_credit'], 2);
        $lrVsNeracaDiff = bcsub($lrNetIncome, $neracaNetIncome, 2);

        $diagnostics = $this->buildDiagnostics($companyId, null, $dateEnd, $statuses);

        return [
            'date_from' => $dateFrom,
            'date_end' => $dateEnd,
            'include_draft' => $includeDraft,
            'only_active' => $onlyActive,
            'total_level5_count' => $coas->count(),
            'displayed_count' => count($rows),
            'rows' => $rows,
            'subtotals' => $subtotals,
            'net_income_row' => [
                'label' => $statusLabel,
                'lr_net_income' => $lrNetIncome,
                'neraca_net_income' => $neracaNetIncome,
                'lr_debit' => $lrBalDebit,
                'lr_credit' => $lrBalCredit,
                'neraca_debit' => $neracaBalDebit,
                'neraca_credit' => $neracaBalCredit,
                'lr_vs_neraca_diff' => $lrVsNeracaDiff,
            ],
            'grand_totals' => $grandTotals,
            'summary' => [
                'ending_difference' => $endingDiff,
                'lr_net_income' => $lrNetIncome,
                'neraca_net_income' => $neracaNetIncome,
                'lr_vs_neraca_diff' => $lrVsNeracaDiff,
                'is_balanced' => bccomp($endingDiff, '0.00', 2) === 0 && bccomp($lrVsNeracaDiff, '0.00', 2) === 0,
            ],
            'diagnostics' => $diagnostics,
        ];
    }

    /**
     * @return list<string>
     */
    private function resolveStatuses(bool $includeDraft): array
    {
        return $includeDraft ? ['draft', 'posting', 'closing'] : ['posting', 'closing'];
    }

    /**
     * Agregasi debit & kredit per coa_id dalam rentang tanggal (inklusif).
     *
     * @param  list<string>  $statuses
     * @return array<int, array{debit: string, credit: string}>
     */
    private function aggregateJournalLines(
        int $companyId,
        ?string $dateFrom,
        string $dateEnd,
        array $statuses,
        string $adjustmentMode = 'all'
    ): array {
        $query = DB::table('acc_journal_lines as l')
            ->join('acc_journals as j', 'j.id', '=', 'l.journal_id')
            ->where('j.company_id', $companyId)
            ->where('l.company_id', $companyId)
            ->whereNotNull('l.coa_id')
            ->whereIn('j.status', $statuses)
            ->where('j.journal_date', '<=', $dateEnd);

        if ($dateFrom !== null) {
            $query->where('j.journal_date', '>=', $dateFrom);
        }

        if ($adjustmentMode === 'exclude_adjustment') {
            $query->where('j.journal_type', '!=', 'Adjustment');
        } elseif ($adjustmentMode === 'only_adjustment') {
            $query->where('j.journal_type', '=', 'Adjustment');
        }

        $rows = $query
            ->groupBy('l.coa_id')
            ->selectRaw('l.coa_id, COALESCE(SUM(l.debit), 0) as sum_debit, COALESCE(SUM(l.credit), 0) as sum_credit')
            ->get();

        $result = [];
        foreach ($rows as $row) {
            $result[(int) $row->coa_id] = [
                'debit' => $this->coaService->normalizeDecimal($row->sum_debit),
                'credit' => $this->coaService->normalizeDecimal($row->sum_credit),
            ];
        }

        return $result;
    }

    /**
     * Agregasi debit & kredit per coa_id secara ketat sebelum $beforeDate (journal_date < $beforeDate).
     *
     * @param  list<string>  $statuses
     * @return array<int, array{debit: string, credit: string}>
     */
    private function aggregateJournalLinesBefore(int $companyId, string $beforeDate, array $statuses): array
    {
        $rows = DB::table('acc_journal_lines as l')
            ->join('acc_journals as j', 'j.id', '=', 'l.journal_id')
            ->where('j.company_id', $companyId)
            ->where('l.company_id', $companyId)
            ->whereNotNull('l.coa_id')
            ->whereIn('j.status', $statuses)
            ->where('j.journal_date', '<', $beforeDate)
            ->groupBy('l.coa_id')
            ->selectRaw('l.coa_id, COALESCE(SUM(l.debit), 0) as sum_debit, COALESCE(SUM(l.credit), 0) as sum_credit')
            ->get();

        $result = [];
        foreach ($rows as $row) {
            $result[(int) $row->coa_id] = [
                'debit' => $this->coaService->normalizeDecimal($row->sum_debit),
                'credit' => $this->coaService->normalizeDecimal($row->sum_credit),
            ];
        }

        return $result;
    }

    /**
     * Diagnostik audit otomatis: jurnal tidak balance, baris coa_id = NULL, jumlah draft, dan L/R tahun lalu.
     *
     * @param  list<string>  $statuses
     * @return array<string, mixed>
     */
    private function buildDiagnostics(
        int $companyId,
        ?string $dateFrom,
        string $dateEnd,
        array $statuses,
        string $priorYearPlNet = '0.00'
    ): array {
        $unbalancedQuery = DB::table('acc_journals')
            ->where('company_id', $companyId)
            ->where('is_balanced', false)
            ->whereIn('status', $statuses)
            ->where('journal_date', '<=', $dateEnd);

        if ($dateFrom !== null) {
            $unbalancedQuery->where('journal_date', '>=', $dateFrom);
        }

        $unbalancedRows = $unbalancedQuery
            ->orderBy('journal_date')
            ->limit(20)
            ->get(['id', 'journal_no', 'journal_date', 'journal_type', 'total_debit', 'total_credit']);

        $unbalancedJournals = [];
        $unbalancedNet = '0.00';
        foreach ($unbalancedRows as $j) {
            $d = $this->coaService->normalizeDecimal($j->total_debit);
            $c = $this->coaService->normalizeDecimal($j->total_credit);
            $diff = bcsub($d, $c, 2);
            $unbalancedNet = bcadd($unbalancedNet, $diff, 2);
            $unbalancedJournals[] = [
                'id' => (int) $j->id,
                'journal_no' => (string) $j->journal_no,
                'journal_date' => substr((string) $j->journal_date, 0, 10),
                'journal_type' => (string) $j->journal_type,
                'total_debit' => $d,
                'total_credit' => $c,
                'diff' => $diff,
            ];
        }

        $nullCoaQuery = DB::table('acc_journal_lines as l')
            ->join('acc_journals as j', 'j.id', '=', 'l.journal_id')
            ->where('j.company_id', $companyId)
            ->where('l.company_id', $companyId)
            ->whereNull('l.coa_id')
            ->whereIn('j.status', $statuses)
            ->where('j.journal_date', '<=', $dateEnd);

        if ($dateFrom !== null) {
            $nullCoaQuery->where('j.journal_date', '>=', $dateFrom);
        }

        $nullCoaAgg = (clone $nullCoaQuery)
            ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(l.debit), 0) as sum_d, COALESCE(SUM(l.credit), 0) as sum_c')
            ->first();

        $nullCoaCount = (int) ($nullCoaAgg->cnt ?? 0);
        $nullCoaDebit = $this->coaService->normalizeDecimal($nullCoaAgg->sum_d ?? 0);
        $nullCoaCredit = $this->coaService->normalizeDecimal($nullCoaAgg->sum_c ?? 0);
        $nullCoaNet = bcsub($nullCoaDebit, $nullCoaCredit, 2);

        $nullCoaSamples = $nullCoaCount > 0
            ? (clone $nullCoaQuery)
                ->orderBy('j.journal_date')
                ->limit(20)
                ->get(['j.journal_no', 'j.journal_date', 'l.debit', 'l.credit'])
                ->map(fn ($r) => [
                    'journal_no' => (string) $r->journal_no,
                    'journal_date' => substr((string) $r->journal_date, 0, 10),
                    'debit' => $this->coaService->normalizeDecimal($r->debit),
                    'credit' => $this->coaService->normalizeDecimal($r->credit),
                ])
                ->all()
            : [];

        $draftCount = (int) DB::table('acc_journals')
            ->where('company_id', $companyId)
            ->where('status', 'draft')
            ->where('journal_date', '<=', $dateEnd)
            ->count();

        return [
            'draft_journals_count' => $draftCount,
            'unbalanced_journals' => $unbalancedJournals,
            'unbalanced_net' => $unbalancedNet,
            'unmapped_coa_lines' => [
                'count' => $nullCoaCount,
                'sum_debit' => $nullCoaDebit,
                'sum_credit' => $nullCoaCredit,
                'net_d_minus_c' => $nullCoaNet,
                'samples' => $nullCoaSamples,
            ],
            'prior_year_pl' => $priorYearPlNet,
            'has_anomalies' => count($unbalancedJournals) > 0 || $nullCoaCount > 0,
        ];
    }

    /**
     * @param  array<string, array<string, mixed>>  $groups
     */
    private function sumSectionGroups(array $groups): string
    {
        $total = '0.00';
        foreach ($groups as $group) {
            $total = bcadd($total, (string) $group['subtotal'], 2);
        }

        return $total;
    }

    /**
     * @param  array<string, array<string, mixed>>  $groups
     * @return list<array<string, mixed>>
     */
    private function attachPercentages(array $groups, string $denominator): array
    {
        $list = [];
        foreach ($groups as $group) {
            $group['percent'] = $this->calcPercent((string) $group['subtotal'], $denominator);
            foreach ($group['accounts'] as $idx => $acc) {
                $group['accounts'][$idx]['percent'] = $this->calcPercent((string) $acc['amount'], $denominator);
            }
            $list[] = $group;
        }

        return $list;
    }

    private function calcPercent(string $amount, string $denominator): float
    {
        if (bccomp($denominator, '0.00', 2) === 0) {
            return 0.0;
        }

        return round(((float) $amount / (float) $denominator) * 100, 2);
    }
}
