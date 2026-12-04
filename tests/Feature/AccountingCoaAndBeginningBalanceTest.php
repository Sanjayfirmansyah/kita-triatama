<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CoreSeeder;
use Database\Seeders\MasterSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Master\Models\Company;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class AccountingCoaAndBeginningBalanceTest extends TestCase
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

    public function test_permissions_guard_coa_and_beginning_balance_routes(): void
    {
        $this->seed([CoreSeeder::class, MasterSeeder::class]);

        $staff = $this->createUserWithRole('staff', 'staff.acc@triatama.id');
        $accStaff = $this->createUserWithRole('acc-staff', 'accstaff@triatama.id');
        $accManager = $this->createUserWithRole('acc-manager', 'accmanager@triatama.id');
        $artama = Company::query()->where('code', 'ARTAMA')->firstOrFail();

        // Staff biasa ditolak (403)
        $this->actingAs($staff)->get('/accounting/coa')->assertForbidden();
        $this->actingAs($staff)->get('/accounting/beginning-balances')->assertForbidden();

        // acc-staff boleh view & manage COA, boleh view Saldo Awal, tapi ditolak manage Saldo Awal
        $this->actingAs($accStaff)
            ->get("/accounting/coa?company_id={$artama->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('modules/accounting/coa/index')
                ->where('canManage', true));

        $this->actingAs($accStaff)
            ->get("/accounting/beginning-balances?company_id={$artama->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('modules/accounting/beginning-balances/index')
                ->where('canManage', false));

        // acc-manager boleh manage keduanya
        $this->actingAs($accManager)
            ->get("/accounting/beginning-balances?company_id={$artama->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('modules/accounting/beginning-balances/index')
                ->where('canManage', true));
    }

    public function test_coa_hierarchy_auto_code_manual_code_reorder_and_delete_protection(): void
    {
        $this->seed([CoreSeeder::class, MasterSeeder::class]);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();
        $artama = Company::query()->where('code', 'ARTAMA')->firstOrFail();
        $triata = Company::query()->where('code', 'TRIATA')->firstOrFail();

        // Level 1 auto code -> 1.00.0.00.0000
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $artama->id,
                'parent_id' => null,
                'use_manual_code' => false,
                'name' => 'ASET',
                'journal_type' => 'aset',
                'normal_balance' => 'D',
                'groups' => 'neraca',
            ])
            ->assertRedirect();

        $lv1 = ChartOfAccount::query()->where('company_id', $artama->id)->where('code', '1.00.0.00.0000')->firstOrFail();
        $this->assertSame(1, $lv1->level);
        $this->assertFalse($lv1->is_postable);

        // Level 2 manual segment 10 -> 1.10.0.00.0000
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $artama->id,
                'parent_id' => $lv1->id,
                'use_manual_code' => true,
                'code' => '10',
                'name' => 'Aset Lancar',
                'journal_type' => 'aset_lancar',
                'normal_balance' => 'D',
                'groups' => 'neraca',
            ])
            ->assertRedirect();
        $lv2 = ChartOfAccount::query()->where('company_id', $artama->id)->where('code', '1.10.0.00.0000')->firstOrFail();

        // Level 3 auto -> 1.10.1.00.0000
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $artama->id,
                'parent_id' => $lv2->id,
                'use_manual_code' => false,
                'name' => 'Kas dan Setara Kas',
                'journal_type' => 'kas_setara_kas',
                'normal_balance' => 'D',
                'groups' => 'neraca',
            ])
            ->assertRedirect();
        $lv3 = ChartOfAccount::query()->where('company_id', $artama->id)->where('code', '1.10.1.00.0000')->firstOrFail();

        // Level 4 auto -> 1.10.1.01.0000
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $artama->id,
                'parent_id' => $lv3->id,
                'use_manual_code' => false,
                'name' => 'Kas',
                'journal_type' => 'kas_setara_kas',
                'normal_balance' => 'D',
                'groups' => 'neraca',
            ])
            ->assertRedirect();
        $lv4 = ChartOfAccount::query()->where('company_id', $artama->id)->where('code', '1.10.1.01.0000')->firstOrFail();

        // Level 5 auto #1 -> 1.10.1.01.0001
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $artama->id,
                'parent_id' => $lv4->id,
                'use_manual_code' => false,
                'name' => 'Kas Kecil Semarang',
                'journal_type' => 'kas_setara_kas',
                'normal_balance' => 'D',
                'groups' => 'neraca',
                'beginning_balance_debit' => '1500000.50',
                'beginning_balance_credit' => '0',
                'beginning_balance_date' => '2026-01-01',
            ])
            ->assertRedirect();
        $lv5a = ChartOfAccount::query()->where('company_id', $artama->id)->where('code', '1.10.1.01.0001')->firstOrFail();
        $this->assertTrue($lv5a->is_postable);
        $this->assertSame('1500000.50', (string) $lv5a->beginning_balance_debit);

        // Level 5 auto #2 -> 1.10.1.01.0002
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $artama->id,
                'parent_id' => $lv4->id,
                'use_manual_code' => false,
                'name' => 'Kas Kecil Surabaya',
                'journal_type' => 'kas_setara_kas',
                'normal_balance' => 'D',
                'groups' => 'neraca',
            ])
            ->assertRedirect();
        $lv5b = ChartOfAccount::query()->where('company_id', $artama->id)->where('code', '1.10.1.01.0002')->firstOrFail();

        // Tolak kode duplikat di company yang sama
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $artama->id,
                'parent_id' => $lv4->id,
                'use_manual_code' => true,
                'code' => '0001',
                'name' => 'Duplikat Kas',
                'journal_type' => 'kas_setara_kas',
                'normal_balance' => 'D',
                'groups' => 'neraca',
            ])
            ->assertSessionHasErrors('code');

        // Isolasi Multi-PT: kode 1.00.0.00.0000 boleh dibuat di TRIATA
        $this->actingAs($superAdmin)
            ->post('/accounting/coa', [
                'company_id' => $triata->id,
                'parent_id' => null,
                'use_manual_code' => false,
                'name' => 'ASET TRIATA',
                'journal_type' => 'aset',
                'normal_balance' => 'D',
                'groups' => 'neraca',
            ])
            ->assertRedirect();
        $this->assertDatabaseHas('acc_chart_of_accounts', [
            'company_id' => $triata->id,
            'code' => '1.00.0.00.0000',
        ]);

        // Reorder moveUp lv5b di atas lv5a
        $this->assertLessThan($lv5b->lft, $lv5a->lft);
        $this->actingAs($superAdmin)
            ->patch("/accounting/coa/{$lv5b->id}/move", ['direction' => 'up'])
            ->assertRedirect();
        $this->assertLessThan($lv5a->fresh()->lft, $lv5b->fresh()->lft);

        // Proteksi hapus parent yang masih punya child
        $this->actingAs($superAdmin)
            ->delete("/accounting/coa/{$lv4->id}")
            ->assertSessionHas('error');
        $this->assertDatabaseHas('acc_chart_of_accounts', ['id' => $lv4->id]);

        // Hapus leaf berhasil
        $this->actingAs($superAdmin)
            ->delete("/accounting/coa/{$lv5b->id}")
            ->assertSessionHas('success');
        $this->assertDatabaseMissing('acc_chart_of_accounts', ['id' => $lv5b->id]);
    }

    public function test_beginning_balance_quick_edit_validation_and_excel_roundtrip(): void
    {
        $this->seed([CoreSeeder::class, MasterSeeder::class]);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();
        $artama = Company::query()->where('code', 'ARTAMA')->firstOrFail();

        $assetAcc = ChartOfAccount::query()->create([
            'company_id' => $artama->id,
            'level' => 5,
            'lft' => 1,
            'rght' => 2,
            'sort_order' => 10,
            'code' => '1.10.1.01.0001',
            'name' => 'Kas Operasional',
            'journal_type' => 'kas_setara_kas',
            'normal_balance' => 'D',
            'groups' => 'neraca',
            'is_postable' => true,
            'beginning_balance_debit' => '0.00',
            'beginning_balance_credit' => '0.00',
        ]);

        $equityAcc = ChartOfAccount::query()->create([
            'company_id' => $artama->id,
            'level' => 5,
            'lft' => 3,
            'rght' => 4,
            'sort_order' => 20,
            'code' => '3.10.1.01.0001',
            'name' => 'Modal Disetor',
            'journal_type' => 'ekuitas',
            'normal_balance' => 'C',
            'groups' => 'neraca',
            'is_postable' => true,
            'beginning_balance_debit' => '0.00',
            'beginning_balance_credit' => '0.00',
        ]);

        // Tolak isi Debit & Kredit sekaligus
        $this->actingAs($superAdmin)
            ->put("/accounting/beginning-balances/{$assetAcc->id}", [
                'beginning_balance_debit' => '100000',
                'beginning_balance_credit' => '50000',
            ])
            ->assertSessionHasErrors('beginning_balance_debit');

        // Edit cepat valid
        $this->actingAs($superAdmin)
            ->put("/accounting/beginning-balances/{$assetAcc->id}", [
                'beginning_balance_debit' => '2500000.75',
                'beginning_balance_credit' => '0',
                'beginning_balance_date' => '2026-01-01',
            ])
            ->assertSessionHas('success');

        $this->assertSame('2500000.75', (string) $assetAcc->fresh()->beginning_balance_debit);

        // Export COA & Template Excel dapat diakses
        $this->actingAs($superAdmin)
            ->get("/accounting/coa/export?company_id={$artama->id}")
            ->assertOk();

        $this->actingAs($superAdmin)
            ->get("/accounting/beginning-balances/template?company_id={$artama->id}")
            ->assertOk();

        // Buat file XLSX format persis acc (baris 1 header, baris 2 instruksi, baris 3+ data)
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->fromArray([
            ['Id', 'Kode Perkiraan', 'Nama Perkiraan', 'Saldo Awal Debet', 'Saldo Awal Credit'],
            ['Jangan ubah informasi pada kolom ini', 'Jangan ubah informasi pada kolom ini', 'Jangan ubah informasi pada kolom ini', 'Masukan data Saldo Awal Debet', 'Masukan data Saldo Awal Credit'],
            [$assetAcc->id, $assetAcc->code, $assetAcc->name, 5000000.25, 0],
            [$equityAcc->id, $equityAcc->code, $equityAcc->name, 0, 5000000.25],
        ]);

        $tmpFile = tempnam(sys_get_temp_dir(), 'bb_test_').'.xlsx';
        (new Xlsx($spreadsheet))->save($tmpFile);

        $uploaded = new UploadedFile(
            $tmpFile,
            'saldo-awal-artama.xlsx',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            null,
            true
        );

        $this->actingAs($superAdmin)
            ->post('/accounting/beginning-balances/import', [
                'company_id' => $artama->id,
                'file' => $uploaded,
                'beginning_balance_date' => '2026-01-01',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        @unlink($tmpFile);

        $this->assertSame('5000000.25', (string) $assetAcc->fresh()->beginning_balance_debit);
        $this->assertSame('5000000.25', (string) $equityAcc->fresh()->beginning_balance_credit);

        // Cek ringkasan di halaman Saldo Awal -> BALANCE 0.00
        $this->actingAs($superAdmin)
            ->get("/accounting/beginning-balances?company_id={$artama->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.total_debit', '5000000.25')
                ->where('summary.total_credit', '5000000.25')
                ->where('summary.difference', '0.00')
                ->where('summary.is_balanced', true));
    }
}
