<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CoreSeeder;
use Database\Seeders\MasterSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Accounting\Models\Journal;
use Modules\Accounting\Models\JournalLine;
use Modules\Accounting\Services\NeracaReportService;
use Modules\Master\Models\Company;
use Tests\TestCase;

class AccountingNeracaReportsTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithRole(string $role, string $email): User
    {
        $user = User::query()->create([
            'code' => strtoupper(str_replace(['@', '.'], '', substr($email, 0, 10))),
            'name' => "User {$role}",
            'email' => $email,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);
        $user->assignRole($role);

        return $user;
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function makeCoa(int $companyId, array $attributes): ChartOfAccount
    {
        static $seq = 1;
        $lft = $seq * 2 - 1;
        $rght = $seq * 2;
        $seq++;

        return ChartOfAccount::query()->create(array_merge([
            'company_id' => $companyId,
            'level' => 5,
            'lft' => $lft,
            'rght' => $rght,
            'sort_order' => $seq * 10,
            'normal_balance' => 'debet',
            'groups' => 'neraca',
            'is_contra' => false,
            'is_postable' => true,
            'beginning_balance_debit' => '0.00',
            'beginning_balance_credit' => '0.00',
        ], $attributes));
    }

    /**
     * @param  list<array{coa_id: ?int, debit?: string, credit?: string}>  $lines
     */
    private function makeJournal(
        int $companyId,
        string $no,
        string $date,
        string $type,
        string $status,
        array $lines
    ): Journal {
        $totalD = '0.00';
        $totalC = '0.00';
        foreach ($lines as $line) {
            $totalD = bcadd($totalD, $line['debit'] ?? '0.00', 2);
            $totalC = bcadd($totalC, $line['credit'] ?? '0.00', 2);
        }

        $journal = Journal::query()->create([
            'company_id' => $companyId,
            'journal_no' => $no,
            'journal_date' => $date,
            'journal_type' => $type,
            'status' => $status,
            'total_debit' => $totalD,
            'total_credit' => $totalC,
            'is_balanced' => bccomp($totalD, $totalC, 2) === 0,
        ]);

        foreach ($lines as $idx => $line) {
            JournalLine::query()->create([
                'journal_id' => $journal->id,
                'company_id' => $companyId,
                'coa_id' => $line['coa_id'],
                'line_no' => $idx + 1,
                'debit' => $line['debit'] ?? '0.00',
                'credit' => $line['credit'] ?? '0.00',
            ]);
        }

        return $journal;
    }

    public function test_permissions_guard_neraca_report_routes(): void
    {
        $this->seed([CoreSeeder::class, MasterSeeder::class]);

        $staff = $this->createUserWithRole('staff', 'staff.rep@triatama.id');
        $accStaff = $this->createUserWithRole('acc-staff', 'accstaff.rep@triatama.id');
        $director = $this->createUserWithRole('director', 'director.rep@triatama.id');
        $artama = Company::query()->where('code', 'ARTAMA')->firstOrFail();

        // Staff ditolak di semua laporan & export
        $this->actingAs($staff)->get('/accounting/reports/balance-sheet')->assertForbidden();
        $this->actingAs($staff)->get('/accounting/reports/trial-balance')->assertForbidden();
        $this->actingAs($staff)->get('/accounting/reports/worksheet')->assertForbidden();
        $this->actingAs($staff)->get('/accounting/reports/balance-sheet/export')->assertForbidden();

        // acc-staff & director boleh akses semua 3 halaman laporan
        $this->actingAs($accStaff)
            ->get("/accounting/reports/balance-sheet?company_id={$artama->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('modules/accounting/reports/balance-sheet')
                ->where('activeCompanyId', $artama->id));

        $this->actingAs($director)
            ->get("/accounting/reports/trial-balance?company_id={$artama->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('modules/accounting/reports/trial-balance'));

        $this->actingAs($director)
            ->get("/accounting/reports/worksheet?company_id={$artama->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('modules/accounting/reports/worksheet'));
    }

    public function test_balance_sheet_trial_balance_and_worksheet_exact_accounting_math(): void
    {
        $this->seed([CoreSeeder::class, MasterSeeder::class]);
        $triata = Company::query()->where('code', 'TRIATA')->firstOrFail();

        // Buat Level 4 parents
        $lv4Kas = $this->makeCoa($triata->id, [
            'level' => 4,
            'is_postable' => false,
            'code' => '1.10.1.01.0000',
            'name' => 'Kas & Bank',
            'journal_type' => 'kas_setara_kas',
        ]);
        $lv4AsetTetap = $this->makeCoa($triata->id, [
            'level' => 4,
            'is_postable' => false,
            'code' => '1.20.1.01.0000',
            'name' => 'Aset Tetap & Investasi',
            'journal_type' => 'aset_tetap',
        ]);
        $lv4Hutang = $this->makeCoa($triata->id, [
            'level' => 4,
            'is_postable' => false,
            'code' => '2.10.1.01.0000',
            'name' => 'Utang Usaha',
            'journal_type' => 'hutang_usaha',
            'normal_balance' => 'credit',
        ]);
        $lv4Modal = $this->makeCoa($triata->id, [
            'level' => 4,
            'is_postable' => false,
            'code' => '3.10.1.01.0000',
            'name' => 'Modal Disetor',
            'journal_type' => 'ekuitas',
            'normal_balance' => 'credit',
        ]);

        // Buat Level 5 Accounts — termasuk:
        // - kontra aset (akumulasi_depresiasi)
        // - investasi_jangka_panjang & aset_tidak_lancar (bug typo legacy acc!)
        // - potongan_pendapatan & retur_pendapatan
        // - beban dengan jurnal balik kredit (bug 'debet' legacy Triata!)
        // - akun pendapatan dengan groups='neraca' (anomali legacy 7.10.1.01.0099!)
        $kas = $this->makeCoa($triata->id, [
            'parent_id' => $lv4Kas->id,
            'code' => '1.10.1.01.0001',
            'name' => 'Kas Operasional',
            'journal_type' => 'kas_setara_kas',
            'beginning_balance_debit' => '10000000.00',
        ]);
        $investasi = $this->makeCoa($triata->id, [
            'parent_id' => $lv4AsetTetap->id,
            'code' => '1.20.1.01.0001',
            'name' => 'Investasi Jangka Panjang',
            'journal_type' => 'investasi_jangka_panjang',
            'beginning_balance_debit' => '5000000.00',
        ]);
        $asetTidakLancar = $this->makeCoa($triata->id, [
            'parent_id' => $lv4AsetTetap->id,
            'code' => '1.20.1.01.0002',
            'name' => 'Aset Tidak Lancar Lainnya',
            'journal_type' => 'aset_tidak_lancar',
            'beginning_balance_debit' => '2000000.00',
        ]);
        $akumDep = $this->makeCoa($triata->id, [
            'parent_id' => $lv4AsetTetap->id,
            'code' => '1.20.1.01.0099',
            'name' => 'Akumulasi Penyusutan',
            'journal_type' => 'akumulasi_depresiasi',
            'normal_balance' => 'credit',
            'is_contra' => true,
            'beginning_balance_credit' => '1000000.00',
        ]);
        $utang = $this->makeCoa($triata->id, [
            'parent_id' => $lv4Hutang->id,
            'code' => '2.10.1.01.0001',
            'name' => 'Utang Vendor',
            'journal_type' => 'hutang_usaha',
            'normal_balance' => 'credit',
            'beginning_balance_credit' => '4000000.00',
        ]);
        $modal = $this->makeCoa($triata->id, [
            'parent_id' => $lv4Modal->id,
            'code' => '3.10.1.01.0001',
            'name' => 'Modal Saham',
            'journal_type' => 'ekuitas',
            'normal_balance' => 'credit',
            'beginning_balance_credit' => '12000000.00',
        ]);
        // Beginning Balance: Debit = 10M + 5M + 2M = 17M; Credit = 1M + 4M + 12M = 17M (BALANCE)

        $pendapatan = $this->makeCoa($triata->id, [
            'code' => '4.10.1.01.0001',
            'name' => 'Pendapatan Jasa',
            'journal_type' => 'pendapatan',
            'normal_balance' => 'credit',
            'groups' => 'laba-rugi',
        ]);
        $potongan = $this->makeCoa($triata->id, [
            'code' => '4.10.2.01.0001',
            'name' => 'Potongan Pendapatan',
            'journal_type' => 'potongan_pendapatan',
            'normal_balance' => 'debet',
            'groups' => 'laba-rugi',
        ]);
        $bebanAdm = $this->makeCoa($triata->id, [
            'code' => '6.10.1.01.0001',
            'name' => 'Beban Operasional',
            'journal_type' => 'beban_administrasi_umum',
            'normal_balance' => 'debet',
            'groups' => 'laba-rugi',
        ]);
        // Akun L/R dengan groups='neraca' (simulasi anomali Triata 7.10.1.01.0099)
        $pendNonOps = $this->makeCoa($triata->id, [
            'code' => '7.10.1.01.0099',
            'name' => 'Pendapatan Lainnya',
            'journal_type' => 'pendapatan_non_operasional',
            'normal_balance' => 'credit',
            'groups' => 'neraca',
        ]);

        // 1. Jurnal Tahun Lalu (2025-12-20): Pendapatan 500.000 (belum ditutup)
        $this->makeJournal($triata->id, 'J-2025-01', '2025-12-20', 'Bank Debit', 'posting', [
            ['coa_id' => $kas->id, 'debit' => '500000.00'],
            ['coa_id' => $pendapatan->id, 'credit' => '500000.00'],
        ]);

        // 2. Jurnal Penyesuaian sebelum periode worksheet (2026-01-10): Beban 300.000
        $this->makeJournal($triata->id, 'ADJ-2026-01', '2026-01-10', 'Adjustment', 'posting', [
            ['coa_id' => $bebanAdm->id, 'debit' => '300000.00'],
            ['coa_id' => $utang->id, 'credit' => '300000.00'],
        ]);

        // 3. Jurnal Pendapatan + Potongan (2026-02-15): Kas 3.800.000, Potongan 200.000, Pendapatan 4.000.000
        $this->makeJournal($triata->id, 'J-2026-02', '2026-02-15', 'Invoice Keluar', 'posting', [
            ['coa_id' => $kas->id, 'debit' => '3800000.00'],
            ['coa_id' => $potongan->id, 'debit' => '200000.00'],
            ['coa_id' => $pendapatan->id, 'credit' => '4000000.00'],
        ]);

        // 4. Jurnal Koreksi/Reversal Kredit di Beban + Pendapatan Non-Ops (2026-02-20)
        //    Kas 150.000 (D), Beban Adm 100.000 (C reversal), Pend Non Ops 50.000 (C)
        $this->makeJournal($triata->id, 'J-2026-03', '2026-02-20', 'Jurnal Umum', 'posting', [
            ['coa_id' => $kas->id, 'debit' => '150000.00'],
            ['coa_id' => $bebanAdm->id, 'credit' => '100000.00'],
            ['coa_id' => $pendNonOps->id, 'credit' => '50000.00'],
        ]);

        // 5. Jurnal Adjustment dalam periode Feb (2026-02-25): Beban Penyusutan 400.000 / Akum Dep 400.000
        $this->makeJournal($triata->id, 'ADJ-2026-02', '2026-02-25', 'Adjustment', 'posting', [
            ['coa_id' => $bebanAdm->id, 'debit' => '400000.00'],
            ['coa_id' => $akumDep->id, 'credit' => '400000.00'],
        ]);

        // 6. Jurnal setelah mid-month cutoff 2026-02-20 (seharusnya tidak masuk jika as_of=2026-02-20)
        //    Sudah dicakup oleh ADJ-2026-02 di 2026-02-25!

        // 7. Jurnal DRAFT (2026-02-18): tidak boleh masuk saat include_draft=false, masuk saat true
        $this->makeJournal($triata->id, 'DRAFT-2026-01', '2026-02-18', 'Invoice Masuk', 'draft', [
            ['coa_id' => $bebanAdm->id, 'debit' => '999000.00'],
            ['coa_id' => $utang->id, 'credit' => '999000.00'],
        ]);

        /** @var NeracaReportService $service */
        $service = app(NeracaReportService::class);

        // === A. Balance Sheet as of 2026-02-28 (Posting only) ===
        $bs = $service->getBalanceSheet($triata->id, '2026-02-28', false);

        // Hitung ekspektasi manual:
        // Kas: 10,000,000 + 500,000 + 3,800,000 + 150,000 = 14,450,000
        // Investasi: 5,000,000; Aset Tidak Lancar: 2,000,000; Akum Dep: -1,400,000 -> Aset Tidak Lancar = 5,600,000
        // Total Aktiva = 20,050,000.00
        // Utang: 4,000,000 + 300,000 = 4,300,000
        // Modal: 12,000,000
        // L/R Tahun Lalu (< 2026): +500,000.00
        // L/R Berjalan YTD 2026:
        //   Pendapatan = 4,000,000; Potongan = 200,000 -> Pendapatan Bersih = 3,800,000
        //   Beban Adm = 300,000 - 100,000 (reversal!) + 400,000 = 600,000 -> Laba Ops = 3,200,000
        //   Pend Non Ops = +50,000 -> L/R Berjalan YTD = 3,250,000.00
        // Total Ekuitas = 12,000,000 + 500,000 + 3,250,000 = 15,750,000.00
        // Total Pasiva = 4,300,000 + 15,750,000 = 20,050,000.00 == Total Aktiva!
        $this->assertSame('20050000.00', $bs['summary']['total_aktiva']);
        $this->assertSame('4300000.00', $bs['summary']['total_kewajiban']);
        $this->assertSame('15750000.00', $bs['summary']['total_ekuitas']);
        $this->assertSame('20050000.00', $bs['summary']['total_pasiva']);
        $this->assertSame('0.00', $bs['summary']['difference']);
        $this->assertTrue($bs['summary']['is_balanced']);
        $this->assertSame('500000.00', $bs['pasiva']['ekuitas']['laba_rugi_tahun_lalu']);
        $this->assertSame('3250000.00', $bs['pasiva']['ekuitas']['laba_rugi_berjalan']);
        $this->assertSame(1, $bs['diagnostics']['draft_journals_count']);

        // === B. Mid-month cutoff 2026-02-20 (ADJ-2026-02 tanggal 25 Feb TIDAK ikut!) ===
        $bsMid = $service->getBalanceSheet($triata->id, '2026-02-20', false);
        $this->assertSame('20450000.00', $bsMid['summary']['total_aktiva']);
        $this->assertSame('3650000.00', $bsMid['pasiva']['ekuitas']['laba_rugi_berjalan']);
        $this->assertTrue($bsMid['summary']['is_balanced']);

        // === C. Include Draft = true (DRAFT-2026-01 masuk, tetap BALANCE!) ===
        $bsDraft = $service->getBalanceSheet($triata->id, '2026-02-28', true);
        $this->assertSame('5299000.00', $bsDraft['summary']['total_kewajiban']);
        $this->assertSame('2251000.00', $bsDraft['pasiva']['ekuitas']['laba_rugi_berjalan']);
        $this->assertTrue($bsDraft['summary']['is_balanced']);

        // === D. Trial Balance as of 2026-02-28 ===
        $tb = $service->getTrialBalance($triata->id, '2026-02-28', false, true);
        $this->assertTrue($tb['totals']['is_balanced']);
        $this->assertSame('0.00', $tb['totals']['ending_difference']);
        $this->assertSame('700000.00', $tb['totals']['adj_debit']);
        $this->assertSame('700000.00', $tb['totals']['adj_credit']);

        // === E. Worksheet (Neraca Lajur) 2026-02-01 .. 2026-02-28 ===
        // Prior-period (< 2026-02-01) harus menyertakan ADJ-2026-01 (300k) dan J-2025-01 (500k)
        // Akun 7.10.1.01.0099 (groups='neraca', journal_type='pendapatan_non_operasional') harus masuk kolom LR!
        $ws = $service->getWorksheet($triata->id, '2026-02-01', '2026-02-28', false, true);
        $this->assertTrue($ws['summary']['is_balanced']);
        $this->assertSame('0.00', $ws['summary']['ending_difference']);
        $this->assertSame('0.00', $ws['summary']['lr_vs_neraca_diff']);
        // Total L/R kumulatif di Worksheet = L/R 2025 (500k) + L/R YTD 2026 (3,250k) = 3,750,000.00
        $this->assertSame('3750000.00', $ws['summary']['lr_net_income']);
        $this->assertSame('3750000.00', $ws['summary']['neraca_net_income']);
        // Pastikan kolom Grand Total LR Debit == LR Kredit dan Neraca Debit == Neraca Kredit
        $this->assertSame($ws['grand_totals']['lr_debit'], $ws['grand_totals']['lr_credit']);
        $this->assertSame($ws['grand_totals']['neraca_debit'], $ws['grand_totals']['neraca_credit']);
    }

    public function test_diagnostics_detects_unbalanced_journal_and_null_coa_lines_and_exports_excel(): void
    {
        $this->seed([CoreSeeder::class, MasterSeeder::class]);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();
        $artama = Company::query()->where('code', 'ARTAMA')->firstOrFail();

        $kas = $this->makeCoa($artama->id, [
            'code' => '1.10.1.01.0001',
            'name' => 'Kas Artama',
            'journal_type' => 'kas_setara_kas',
            'beginning_balance_debit' => '1000000.00',
        ]);
        $modal = $this->makeCoa($artama->id, [
            'code' => '3.10.1.01.0001',
            'name' => 'Modal Artama',
            'journal_type' => 'ekuitas',
            'normal_balance' => 'credit',
            'beginning_balance_credit' => '1000000.00',
        ]);

        // Jurnal tidak balance (simulasi 260126-032): K=500.000
        $this->makeJournal($artama->id, '260126-032', '2026-01-26', 'Bank Credit', 'posting', [
            ['coa_id' => $kas->id, 'credit' => '500000.00'],
        ]);

        // Jurnal dengan baris coa_id = NULL (simulasi 260331-040): D Kas 300.000, K NULL 300.000
        $this->makeJournal($artama->id, '260331-040', '2026-03-31', 'Bank Debit', 'posting', [
            ['coa_id' => $kas->id, 'debit' => '300000.00'],
            ['coa_id' => null, 'credit' => '300000.00'],
        ]);

        /** @var NeracaReportService $service */
        $service = app(NeracaReportService::class);
        $bs = $service->getBalanceSheet($artama->id, '2026-03-31', false);

        // Aktiva = 1,000,000 - 500,000 + 300,000 = 800,000; Pasiva = 1,000,000; Diff = -200,000.00
        // Anomali: unbalanced = -500,000.00, null_coa credit = 300,000.00 (net D-C = -300,000.00)
        $this->assertFalse($bs['summary']['is_balanced']);
        $this->assertSame('-200000.00', $bs['summary']['difference']);
        $this->assertTrue($bs['diagnostics']['has_anomalies']);
        $this->assertCount(1, $bs['diagnostics']['unbalanced_journals']);
        $this->assertSame('260126-032', $bs['diagnostics']['unbalanced_journals'][0]['journal_no']);
        $this->assertSame(1, $bs['diagnostics']['unmapped_coa_lines']['count']);
        $this->assertSame('300000.00', $bs['diagnostics']['unmapped_coa_lines']['sum_credit']);

        // Ketiga endpoint Export Excel harus mengembalikan HTTP 200 XLSX
        $this->actingAs($superAdmin)
            ->get("/accounting/reports/balance-sheet/export?company_id={$artama->id}&as_of=2026-03-31")
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $this->actingAs($superAdmin)
            ->get("/accounting/reports/trial-balance/export?company_id={$artama->id}&as_of=2026-03-31")
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $this->actingAs($superAdmin)
            ->get("/accounting/reports/worksheet/export?company_id={$artama->id}&date_from=2026-01-01&date_end=2026-03-31")
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
}
