<?php

namespace Modules\Accounting\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Accounting\Support\CoaCatalog;
use Modules\Master\Models\Company;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CoaExcelService
{
    public function __construct(
        private readonly CoaService $coaService,
    ) {}

    public function exportCoa(Company $company): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Daftar COA');

        $headers = [
            'A1' => 'Id',
            'B1' => 'Kode Perkiraan',
            'C1' => 'Nama Perkiraan',
            'D1' => 'Level',
            'E1' => 'Transaksi',
            'F1' => 'Jenis Jurnal',
            'G1' => 'Saldo Normal',
            'H1' => 'Post',
            'I1' => 'Saldo Awal Debet',
            'J1' => 'Saldo Awal Credit',
        ];

        foreach ($headers as $cell => $label) {
            $sheet->setCellValue($cell, $label);
        }

        $sheet->getStyle('A1:J1')->applyFromArray([
            'font' => ['bold' => true, 'color' => ['argb' => 'FFFFFFFF']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'color' => ['argb' => 'FF092F60']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['argb' => 'FFD0D7DE']]],
        ]);
        $sheet->getRowDimension(1)->setRowHeight(24);

        $rows = ChartOfAccount::query()
            ->where('company_id', $company->id)
            ->orderBy('lft')
            ->orderBy('code')
            ->orderBy('id')
            ->get();

        $rowIndex = 2;
        foreach ($rows as $coa) {
            $sheet->setCellValue("A{$rowIndex}", $coa->id);
            $sheet->setCellValueExplicit("B{$rowIndex}", (string) $coa->code, DataType::TYPE_STRING);
            $sheet->setCellValue("C{$rowIndex}", $coa->name);
            $sheet->setCellValue("D{$rowIndex}", $coa->level);
            $sheet->setCellValue("E{$rowIndex}", $coa->is_postable ? 'Ya' : 'Tidak');
            $sheet->setCellValue("F{$rowIndex}", CoaCatalog::journalTypeLabel($coa->journal_type));
            $sheet->setCellValue("G{$rowIndex}", CoaCatalog::NORMAL_BALANCES[$coa->normal_balance] ?? $coa->normal_balance);
            $sheet->setCellValue("H{$rowIndex}", CoaCatalog::POST_GROUPS[$coa->groups] ?? $coa->groups);
            $sheet->setCellValue("I{$rowIndex}", (float) $coa->beginning_balance_debit);
            $sheet->setCellValue("J{$rowIndex}", (float) $coa->beginning_balance_credit);
            $rowIndex++;
        }

        if ($rowIndex > 2) {
            $lastRow = $rowIndex - 1;
            $sheet->getStyle("I2:J{$lastRow}")->getNumberFormat()->setFormatCode('#,##0.00');
            $sheet->getStyle("D2:E{$lastRow}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
            $sheet->getStyle("G2:H{$lastRow}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
        }

        foreach (['A' => 10, 'B' => 20, 'C' => 42, 'D' => 8, 'E' => 12, 'F' => 28, 'G' => 14, 'H' => 14, 'I' => 20, 'J' => 20] as $col => $width) {
            $sheet->getColumnDimension($col)->setWidth($width);
        }

        $filename = 'daftar-coa-'.strtolower($company->code).'.xlsx';

        return $this->streamSpreadsheet($spreadsheet, $filename);
    }

    /**
     * Format 5 kolom 100% kompatibel dengan ArtamaAccChartOfAccountsController::beginningBalanceExportImportXls().
     */
    public function exportBeginningBalanceTemplate(Company $company): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Sheet 1');

        $sheet->setCellValue('A1', 'Id');
        $sheet->setCellValue('B1', 'Kode Perkiraan');
        $sheet->setCellValue('C1', 'Nama Perkiraan');
        $sheet->setCellValue('D1', 'Saldo Awal Debet');
        $sheet->setCellValue('E1', 'Saldo Awal Credit');

        $sheet->setCellValue('A2', 'Jangan ubah informasi pada kolom ini');
        $sheet->setCellValue('B2', 'Jangan ubah informasi pada kolom ini');
        $sheet->setCellValue('C2', 'Jangan ubah informasi pada kolom ini');
        $sheet->setCellValue('D2', 'Masukan data Saldo Awal Debet');
        $sheet->setCellValue('E2', 'Masukan data Saldo Awal Credit');

        $sheet->getStyle('A1:E1')->applyFromArray([
            'font' => ['bold' => true],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER],
            'borders' => ['top' => ['borderStyle' => Border::BORDER_THIN]],
        ]);

        $sheet->getStyle('A2:E2')->applyFromArray([
            'font' => ['color' => ['argb' => 'FF757575']],
            'alignment' => ['vertical' => Alignment::VERTICAL_TOP, 'wrapText' => true],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'color' => ['argb' => 'FFEFEFEF']],
        ]);

        $rows = ChartOfAccount::query()
            ->where('company_id', $company->id)
            ->where('level', 5)
            ->orderBy('lft')
            ->orderBy('code')
            ->orderBy('id')
            ->get(['id', 'code', 'name', 'beginning_balance_debit', 'beginning_balance_credit']);

        $rowIndex = 3;
        foreach ($rows as $coa) {
            $sheet->setCellValue("A{$rowIndex}", $coa->id);
            $sheet->setCellValueExplicit("B{$rowIndex}", (string) $coa->code, DataType::TYPE_STRING);
            $sheet->setCellValue("C{$rowIndex}", $coa->name);
            $sheet->setCellValue("D{$rowIndex}", (float) $coa->beginning_balance_debit);
            $sheet->setCellValue("E{$rowIndex}", (float) $coa->beginning_balance_credit);
            $rowIndex++;
        }

        if ($rowIndex > 3) {
            $lastRow = $rowIndex - 1;
            $sheet->getStyle("D3:E{$lastRow}")->getNumberFormat()->setFormatCode('#,##0.00');
        }

        foreach (['A' => 12, 'B' => 22, 'C' => 46, 'D' => 22, 'E' => 22] as $col => $width) {
            $sheet->getColumnDimension($col)->setWidth($width);
        }

        $filename = 'template-saldo-awal-'.strtolower($company->code).'.xlsx';

        return $this->streamSpreadsheet($spreadsheet, $filename);
    }

    /**
     * @return array{
     *     updated: int,
     *     skipped: int,
     *     summary: array{
     *         total_accounts: int,
     *         total_level5: int,
     *         filled_count: int,
     *         total_debit: string,
     *         total_credit: string,
     *         difference: string,
     *         is_balanced: bool,
     *         duplicate_code_count: int
     *     }
     * }
     */
    public function importBeginningBalances(
        Company $company,
        UploadedFile $file,
        int $userId,
        ?string $defaultDate = null
    ): array {
        $spreadsheet = IOFactory::load($file->getRealPath());
        $sheetRows = $spreadsheet->getActiveSheet()->toArray(null, true, false, false);

        if (count($sheetRows) < 2) {
            throw ValidationException::withMessages([
                'file' => 'File Excel kosong atau tidak memiliki baris data Saldo Awal.',
            ]);
        }

        $level5Accounts = ChartOfAccount::query()
            ->where('company_id', $company->id)
            ->where('level', 5)
            ->get(['id', 'legacy_id', 'code', 'name']);

        $byId = [];
        $byLegacyId = [];
        $byCode = [];

        foreach ($level5Accounts as $acc) {
            $byId[(int) $acc->id] = $acc;
            if ($acc->legacy_id !== null) {
                $byLegacyId[(int) $acc->legacy_id] = $acc;
            }
            $codeKey = trim((string) $acc->code);
            if ($codeKey !== '' && ! isset($byCode[$codeKey])) {
                $byCode[$codeKey] = $acc;
            }
        }

        $errors = [];
        $pendingUpdates = [];
        $skipped = 0;

        foreach ($sheetRows as $rowIdx => $excel) {
            $rowNumber = $rowIdx + 1;

            // Lewati baris header (baris 1)
            if ($rowNumber === 1) {
                continue;
            }

            $rawId = trim((string) ($excel[0] ?? ''));
            $rawCode = trim((string) ($excel[1] ?? ''));
            $rawDebit = $excel[3] ?? null;
            $rawCredit = $excel[4] ?? null;

            // Lewati baris kosong total atau baris instruksi legacy ("Jangan ubah informasi...")
            if ($rawId === '' && $rawCode === '') {
                continue;
            }
            if (! is_numeric($rawId) && str_contains(strtolower($rawId), 'jangan ubah')) {
                continue;
            }

            $target = null;
            if ($rawId !== '' && is_numeric($rawId)) {
                $numericId = (int) $rawId;
                $target = $byId[$numericId] ?? $byLegacyId[$numericId] ?? null;
            }
            if (! $target && $rawCode !== '') {
                $target = $byCode[$rawCode] ?? null;
            }

            if (! $target) {
                $skipped++;

                continue;
            }

            $debit = $this->coaService->normalizeDecimal($rawDebit);
            $credit = $this->coaService->normalizeDecimal($rawCredit);

            if (bccomp($debit, '0.00', 2) < 0 || bccomp($credit, '0.00', 2) < 0) {
                $errors[] = "Baris {$rowNumber} ({$target->code}): nominal saldo awal tidak boleh negatif.";

                continue;
            }

            if (bccomp($debit, '0.00', 2) > 0 && bccomp($credit, '0.00', 2) > 0) {
                $errors[] = "Baris {$rowNumber} ({$target->code}): tidak boleh mengisi Saldo Awal Debet dan Kredit sekaligus.";

                continue;
            }

            $pendingUpdates[(int) $target->id] = [
                'debit' => $debit,
                'credit' => $credit,
            ];
        }

        if (! empty($errors)) {
            $preview = implode(' ', array_slice($errors, 0, 5));
            $more = count($errors) > 5 ? ' (dan '.(count($errors) - 5).' kesalahan lainnya)' : '';

            throw ValidationException::withMessages([
                'file' => $preview.$more,
            ]);
        }

        if (empty($pendingUpdates)) {
            throw ValidationException::withMessages([
                'file' => 'Tidak ada baris akun Level 5 yang cocok dengan perusahaan aktif pada file Excel.',
            ]);
        }

        DB::transaction(function () use ($pendingUpdates, $userId, $defaultDate): void {
            $now = now();
            foreach ($pendingUpdates as $coaId => $amounts) {
                $payload = [
                    'beginning_balance_debit' => $amounts['debit'],
                    'beginning_balance_credit' => $amounts['credit'],
                    'updated_by' => $userId,
                    'updated_at' => $now,
                ];

                if ($defaultDate !== null && $defaultDate !== '') {
                    $payload['beginning_balance_date'] = $defaultDate;
                }

                DB::table('acc_chart_of_accounts')
                    ->where('id', $coaId)
                    ->update($payload);
            }
        });

        $summary = $this->coaService->getBeginningBalanceSummary($company->id);

        activity('accounting')
            ->causedBy($userId)
            ->withProperties([
                'company_id' => $company->id,
                'company_code' => $company->code,
                'filename' => $file->getClientOriginalName(),
                'updated_count' => count($pendingUpdates),
                'skipped_count' => $skipped,
                'total_debit' => $summary['total_debit'],
                'total_credit' => $summary['total_credit'],
                'is_balanced' => $summary['is_balanced'],
            ])
            ->log('Import Saldo Awal COA via Excel');

        return [
            'updated' => count($pendingUpdates),
            'skipped' => $skipped,
            'summary' => $summary,
        ];
    }

    private function streamSpreadsheet(Spreadsheet $spreadsheet, string $filename): StreamedResponse
    {
        return response()->streamDownload(function () use ($spreadsheet): void {
            $writer = new Xlsx($spreadsheet);
            $writer->save('php://output');
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }
}
