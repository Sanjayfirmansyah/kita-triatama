<?php

namespace Modules\Accounting\Services;

use Modules\Master\Models\Company;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class NeracaExcelService
{
    /**
     * Export Neraca (%) ke Excel .xlsx (Aktiva + Kewajiban & Ekuitas).
     *
     * @param  array<string, mixed>  $report
     */
    public function exportBalanceSheet(Company $company, array $report, bool $isGlobal): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Neraca');

        $modeLabel = $isGlobal ? 'Global (Level 4)' : 'Detail (Level 5)';
        $statusLabel = $report['include_draft'] ? 'Termasuk Draft' : 'Posting & Closing';

        $sheet->setCellValue('A1', strtoupper($company->legal_name ?: $company->name));
        $sheet->setCellValue('A2', "LAPORAN NERACA — {$modeLabel} ({$statusLabel})");
        $sheet->setCellValue('A3', 'Per Tanggal: '.$report['as_of']);
        $sheet->mergeCells('A1:D1');
        $sheet->mergeCells('A2:D2');
        $sheet->mergeCells('A3:D3');
        $sheet->getStyle('A1:A2')->getFont()->setBold(true);
        $sheet->getStyle('A1')->getFont()->setSize(13);

        $row = 5;
        $sheet->setCellValue("A{$row}", 'Kode');
        $sheet->setCellValue("B{$row}", 'Keterangan Perkiraan');
        $sheet->setCellValue("C{$row}", 'Nominal (Rp)');
        $sheet->setCellValue("D{$row}", '%');
        $this->styleHeader($sheet, "A{$row}:D{$row}");
        $row++;

        $writeSection = function (string $title, array $section) use ($sheet, &$row, $isGlobal): void {
            $sheet->setCellValue("A{$row}", '');
            $sheet->setCellValue("B{$row}", $title);
            $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
            $sheet->getStyle("A{$row}:D{$row}")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setARGB('FFE9F2FC');
            $row++;

            foreach ($section['groups'] as $group) {
                if (! $isGlobal) {
                    $sheet->setCellValueExplicit("A{$row}", (string) $group['code'], DataType::TYPE_STRING);
                    $sheet->setCellValue("B{$row}", strtoupper((string) $group['name']));
                    $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
                    $row++;

                    foreach ($group['accounts'] as $acc) {
                        $sheet->setCellValueExplicit("A{$row}", (string) $acc['code'], DataType::TYPE_STRING);
                        $sheet->setCellValue("B{$row}", '   '.$acc['name']);
                        $sheet->setCellValue("C{$row}", (float) $acc['amount']);
                        $sheet->setCellValue("D{$row}", (float) $acc['percent'] / 100);
                        $row++;
                    }
                }

                $sheet->setCellValueExplicit("A{$row}", (string) $group['code'], DataType::TYPE_STRING);
                $sheet->setCellValue("B{$row}", ($isGlobal ? '' : 'TOTAL ').strtoupper((string) $group['name']));
                $sheet->setCellValue("C{$row}", (float) $group['subtotal']);
                $sheet->setCellValue("D{$row}", (float) $group['percent'] / 100);
                $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
                $row++;
            }

            $sheet->setCellValue("B{$row}", 'TOTAL '.strtoupper($title));
            $sheet->setCellValue("C{$row}", (float) $section['total']);
            $sheet->setCellValue("D{$row}", (float) $section['percent'] / 100);
            $this->styleSubtotal($sheet, "A{$row}:D{$row}");
            $row += 2;
        };

        // AKTIVA
        $writeSection('Aset Lancar', $report['aktiva']['aset_lancar']);
        $writeSection('Aset Tidak Lancar', $report['aktiva']['aset_tidak_lancar']);

        $sheet->setCellValue("B{$row}", 'TOTAL AKTIVA');
        $sheet->setCellValue("C{$row}", (float) $report['aktiva']['total']);
        $sheet->setCellValue("D{$row}", 1.0);
        $this->styleGrandTotal($sheet, "A{$row}:D{$row}");
        $row += 2;

        // PASIVA
        $writeSection('Kewajiban Lancar', $report['pasiva']['kewajiban_lancar']);
        $writeSection('Kewajiban Tidak Lancar', $report['pasiva']['kewajiban_tidak_lancar']);

        // EKUITAS
        $ekuitas = $report['pasiva']['ekuitas'];
        $sheet->setCellValue("B{$row}", 'Ekuitas');
        $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
        $sheet->getStyle("A{$row}:D{$row}")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setARGB('FFE9F2FC');
        $row++;

        foreach ($ekuitas['groups'] as $group) {
            if (! $isGlobal) {
                $sheet->setCellValueExplicit("A{$row}", (string) $group['code'], DataType::TYPE_STRING);
                $sheet->setCellValue("B{$row}", strtoupper((string) $group['name']));
                $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
                $row++;

                foreach ($group['accounts'] as $acc) {
                    $sheet->setCellValueExplicit("A{$row}", (string) $acc['code'], DataType::TYPE_STRING);
                    $sheet->setCellValue("B{$row}", '   '.$acc['name']);
                    $sheet->setCellValue("C{$row}", (float) $acc['amount']);
                    $sheet->setCellValue("D{$row}", (float) $acc['percent'] / 100);
                    $row++;
                }
            }
            $sheet->setCellValueExplicit("A{$row}", (string) $group['code'], DataType::TYPE_STRING);
            $sheet->setCellValue("B{$row}", ($isGlobal ? '' : 'TOTAL ').strtoupper((string) $group['name']));
            $sheet->setCellValue("C{$row}", (float) $group['subtotal']);
            $sheet->setCellValue("D{$row}", (float) $group['percent'] / 100);
            $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
            $row++;
        }

        if (bccomp((string) $ekuitas['laba_rugi_tahun_lalu'], '0.00', 2) !== 0) {
            $sheet->setCellValue("B{$row}", 'LABA/RUGI TAHUN LALU BELUM DITUTUP');
            $sheet->setCellValue("C{$row}", (float) $ekuitas['laba_rugi_tahun_lalu']);
            $sheet->setCellValue("D{$row}", (float) $ekuitas['laba_rugi_tahun_lalu_percent'] / 100);
            $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
            $row++;
        }

        $sheet->setCellValue("B{$row}", 'LABA/RUGI BERJALAN (YTD)');
        $sheet->setCellValue("C{$row}", (float) $ekuitas['laba_rugi_berjalan']);
        $sheet->setCellValue("D{$row}", (float) $ekuitas['laba_rugi_berjalan_percent'] / 100);
        $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);
        $row++;

        $sheet->setCellValue("B{$row}", 'TOTAL EKUITAS');
        $sheet->setCellValue("C{$row}", (float) $ekuitas['total']);
        $sheet->setCellValue("D{$row}", (float) $ekuitas['percent'] / 100);
        $this->styleSubtotal($sheet, "A{$row}:D{$row}");
        $row += 2;

        $sheet->setCellValue("B{$row}", 'TOTAL KEWAJIBAN DAN EKUITAS (PASIVA)');
        $sheet->setCellValue("C{$row}", (float) $report['pasiva']['total']);
        $sheet->setCellValue("D{$row}", 1.0);
        $this->styleGrandTotal($sheet, "A{$row}:D{$row}");
        $row++;

        $sheet->setCellValue("B{$row}", 'SELISIH (AKTIVA - PASIVA)');
        $sheet->setCellValue("C{$row}", (float) $report['summary']['difference']);
        $sheet->getStyle("A{$row}:D{$row}")->getFont()->setBold(true);

        $sheet->getStyle("C6:C{$row}")->getNumberFormat()->setFormatCode('#,##0.00');
        $sheet->getStyle("D6:D{$row}")->getNumberFormat()->setFormatCode('0.00%');

        foreach (['A' => 20, 'B' => 48, 'C' => 24, 'D' => 12] as $col => $width) {
            $sheet->getColumnDimension($col)->setWidth($width);
        }

        $filename = sprintf('neraca-%s-%s.xlsx', strtolower($company->code), $report['as_of']);

        return $this->streamSpreadsheet($spreadsheet, $filename);
    }

    /**
     * Export Neraca Saldo ke Excel .xlsx.
     *
     * @param  array<string, mixed>  $report
     */
    public function exportTrialBalance(Company $company, array $report): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Neraca Saldo');

        $statusLabel = $report['include_draft'] ? 'Termasuk Draft' : 'Posting & Closing';
        $sheet->setCellValue('A1', strtoupper($company->legal_name ?: $company->name));
        $sheet->setCellValue('A2', "LAPORAN NERACA SALDO ({$statusLabel})");
        $sheet->setCellValue('A3', 'Per Tanggal: '.$report['as_of']);
        $sheet->mergeCells('A1:J1');
        $sheet->mergeCells('A2:J2');
        $sheet->mergeCells('A3:J3');
        $sheet->getStyle('A1:A2')->getFont()->setBold(true);

        $headers = [
            'A5' => 'Kode Akun',
            'B5' => 'Nama Akun',
            'C5' => 'NS',
            'D5' => 'Saldo Awal (D-K)',
            'E5' => 'Mutasi Debit',
            'F5' => 'Mutasi Kredit',
            'G5' => 'Penyesuaian Debit',
            'H5' => 'Penyesuaian Kredit',
            'I5' => 'Saldo Akhir Debit',
            'J5' => 'Saldo Akhir Kredit',
        ];
        foreach ($headers as $cell => $label) {
            $sheet->setCellValue($cell, $label);
        }
        $this->styleHeader($sheet, 'A5:J5');

        $row = 6;
        foreach ($report['rows'] as $item) {
            $sheet->setCellValueExplicit("A{$row}", (string) $item['code'], DataType::TYPE_STRING);
            $sheet->setCellValue("B{$row}", (string) $item['name']);
            $sheet->setCellValue("C{$row}", (string) $item['normal_balance']);
            $sheet->setCellValue("D{$row}", (float) $item['bb_signed']);
            $sheet->setCellValue("E{$row}", (float) $item['mutasi_debit']);
            $sheet->setCellValue("F{$row}", (float) $item['mutasi_credit']);
            $sheet->setCellValue("G{$row}", (float) $item['adj_debit']);
            $sheet->setCellValue("H{$row}", (float) $item['adj_credit']);
            $sheet->setCellValue("I{$row}", (float) $item['ending_debit']);
            $sheet->setCellValue("J{$row}", (float) $item['ending_credit']);
            $row++;
        }

        $totals = $report['totals'];
        $sheet->setCellValue("B{$row}", 'TOTAL');
        $sheet->setCellValue("D{$row}", (float) $totals['bb_signed']);
        $sheet->setCellValue("E{$row}", (float) $totals['mutasi_debit']);
        $sheet->setCellValue("F{$row}", (float) $totals['mutasi_credit']);
        $sheet->setCellValue("G{$row}", (float) $totals['adj_debit']);
        $sheet->setCellValue("H{$row}", (float) $totals['adj_credit']);
        $sheet->setCellValue("I{$row}", (float) $totals['ending_debit']);
        $sheet->setCellValue("J{$row}", (float) $totals['ending_credit']);
        $this->styleGrandTotal($sheet, "A{$row}:J{$row}");

        $sheet->getStyle("D6:J{$row}")->getNumberFormat()->setFormatCode('#,##0.00');
        $sheet->getStyle("C6:C{$row}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        foreach (['A' => 18, 'B' => 42, 'C' => 6, 'D' => 20, 'E' => 20, 'F' => 20, 'G' => 18, 'H' => 18, 'I' => 20, 'J' => 20] as $col => $width) {
            $sheet->getColumnDimension($col)->setWidth($width);
        }

        $filename = sprintf('neraca-saldo-%s-%s.xlsx', strtolower($company->code), $report['as_of']);

        return $this->streamSpreadsheet($spreadsheet, $filename);
    }

    /**
     * Export Neraca Lajur 12 Kolom ke Excel .xlsx.
     *
     * @param  array<string, mixed>  $report
     */
    public function exportWorksheet(Company $company, array $report): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Neraca Lajur');

        $statusLabel = $report['include_draft'] ? 'Termasuk Draft' : 'Posting & Closing';
        $sheet->setCellValue('A1', strtoupper($company->legal_name ?: $company->name));
        $sheet->setCellValue('A2', "LAPORAN NERACA LAJUR ({$statusLabel})");
        $sheet->setCellValue('A3', "Periode: {$report['date_from']} s/d {$report['date_end']}");
        $sheet->mergeCells('A1:N1');
        $sheet->mergeCells('A2:N2');
        $sheet->mergeCells('A3:N3');
        $sheet->getStyle('A1:A2')->getFont()->setBold(true);

        $sheet->setCellValue('A5', 'Kode Akun');
        $sheet->setCellValue('B5', 'Nama Akun');
        $sheet->setCellValue('C5', 'Saldo Awal');
        $sheet->setCellValue('E5', 'Mutasi');
        $sheet->setCellValue('G5', 'Jurnal Penyesuaian');
        $sheet->setCellValue('I5', 'Saldo Akhir');
        $sheet->setCellValue('K5', 'Laba Rugi');
        $sheet->setCellValue('M5', 'Neraca');

        $sheet->mergeCells('A5:A6');
        $sheet->mergeCells('B5:B6');
        $sheet->mergeCells('C5:D5');
        $sheet->mergeCells('E5:F5');
        $sheet->mergeCells('G5:H5');
        $sheet->mergeCells('I5:J5');
        $sheet->mergeCells('K5:L5');
        $sheet->mergeCells('M5:N5');

        $subHeaders = ['C6' => 'Debit', 'D6' => 'Kredit', 'E6' => 'Debit', 'F6' => 'Kredit', 'G6' => 'Debit', 'H6' => 'Kredit', 'I6' => 'Debit', 'J6' => 'Kredit', 'K6' => 'Debit', 'L6' => 'Kredit', 'M6' => 'Debit', 'N6' => 'Kredit'];
        foreach ($subHeaders as $cell => $label) {
            $sheet->setCellValue($cell, $label);
        }
        $this->styleHeader($sheet, 'A5:N6');

        $row = 7;
        foreach ($report['rows'] as $item) {
            $sheet->setCellValueExplicit("A{$row}", (string) $item['code'], DataType::TYPE_STRING);
            $sheet->setCellValue("B{$row}", (string) $item['name']);
            $sheet->setCellValue("C{$row}", (float) $item['sa_debit']);
            $sheet->setCellValue("D{$row}", (float) $item['sa_credit']);
            $sheet->setCellValue("E{$row}", (float) $item['mutasi_debit']);
            $sheet->setCellValue("F{$row}", (float) $item['mutasi_credit']);
            $sheet->setCellValue("G{$row}", (float) $item['adj_debit']);
            $sheet->setCellValue("H{$row}", (float) $item['adj_credit']);
            $sheet->setCellValue("I{$row}", (float) $item['ending_debit']);
            $sheet->setCellValue("J{$row}", (float) $item['ending_credit']);
            $sheet->setCellValue("K{$row}", (float) $item['lr_debit']);
            $sheet->setCellValue("L{$row}", (float) $item['lr_credit']);
            $sheet->setCellValue("M{$row}", (float) $item['neraca_debit']);
            $sheet->setCellValue("N{$row}", (float) $item['neraca_credit']);
            $row++;
        }

        $sub = $report['subtotals'];
        $sheet->setCellValue("B{$row}", 'SUBTOTAL');
        $sheet->setCellValue("C{$row}", (float) $sub['sa_debit']);
        $sheet->setCellValue("D{$row}", (float) $sub['sa_credit']);
        $sheet->setCellValue("E{$row}", (float) $sub['mutasi_debit']);
        $sheet->setCellValue("F{$row}", (float) $sub['mutasi_credit']);
        $sheet->setCellValue("G{$row}", (float) $sub['adj_debit']);
        $sheet->setCellValue("H{$row}", (float) $sub['adj_credit']);
        $sheet->setCellValue("I{$row}", (float) $sub['ending_debit']);
        $sheet->setCellValue("J{$row}", (float) $sub['ending_credit']);
        $sheet->setCellValue("K{$row}", (float) $sub['lr_debit']);
        $sheet->setCellValue("L{$row}", (float) $sub['lr_credit']);
        $sheet->setCellValue("M{$row}", (float) $sub['neraca_debit']);
        $sheet->setCellValue("N{$row}", (float) $sub['neraca_credit']);
        $this->styleSubtotal($sheet, "A{$row}:N{$row}");
        $row++;

        $net = $report['net_income_row'];
        $sheet->setCellValue("B{$row}", strtoupper((string) $net['label']));
        $sheet->setCellValue("K{$row}", (float) $net['lr_debit']);
        $sheet->setCellValue("L{$row}", (float) $net['lr_credit']);
        $sheet->setCellValue("M{$row}", (float) $net['neraca_debit']);
        $sheet->setCellValue("N{$row}", (float) $net['neraca_credit']);
        $sheet->getStyle("A{$row}:N{$row}")->getFont()->setBold(true);
        $row++;

        $gt = $report['grand_totals'];
        $sheet->setCellValue("B{$row}", 'GRAND TOTAL');
        $sheet->setCellValue("K{$row}", (float) $gt['lr_debit']);
        $sheet->setCellValue("L{$row}", (float) $gt['lr_credit']);
        $sheet->setCellValue("M{$row}", (float) $gt['neraca_debit']);
        $sheet->setCellValue("N{$row}", (float) $gt['neraca_credit']);
        $this->styleGrandTotal($sheet, "A{$row}:N{$row}");

        $sheet->getStyle("C7:N{$row}")->getNumberFormat()->setFormatCode('#,##0.00');

        foreach (['A' => 18, 'B' => 38, 'C' => 18, 'D' => 18, 'E' => 18, 'F' => 18, 'G' => 16, 'H' => 16, 'I' => 18, 'J' => 18, 'K' => 18, 'L' => 18, 'M' => 18, 'N' => 18] as $col => $width) {
            $sheet->getColumnDimension($col)->setWidth($width);
        }

        $filename = sprintf('neraca-lajur-%s-%s-sd-%s.xlsx', strtolower($company->code), $report['date_from'], $report['date_end']);

        return $this->streamSpreadsheet($spreadsheet, $filename);
    }

    private function styleHeader(\PhpOffice\PhpSpreadsheet\Worksheet\Worksheet $sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => ['bold' => true, 'color' => ['argb' => 'FFFFFFFF']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'color' => ['argb' => 'FF092F60']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['argb' => 'FFD0D7DE']]],
        ]);
    }

    private function styleSubtotal(\PhpOffice\PhpSpreadsheet\Worksheet\Worksheet $sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => ['bold' => true],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'color' => ['argb' => 'FFF1F5F9']],
            'borders' => ['top' => ['borderStyle' => Border::BORDER_THIN], 'bottom' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
    }

    private function styleGrandTotal(\PhpOffice\PhpSpreadsheet\Worksheet\Worksheet $sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => ['bold' => true, 'color' => ['argb' => 'FFFFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'color' => ['argb' => 'FF159C9B']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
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
