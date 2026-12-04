<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CoreSeeder;
use Database\Seeders\MasterSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Modules\Core\Models\Menu;
use Modules\Master\Models\BankAccount;
use Modules\Master\Models\Branch;
use Modules\Master\Models\Company;
use Modules\Master\Models\Department;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class DynamicMenuAndMasterTest extends TestCase
{
    use RefreshDatabase;

    public function test_dynamic_sidebar_navigation_is_shared_and_filtered_by_permission(): void
    {
        $this->seed(CoreSeeder::class);

        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('dashboard/index')
                    ->has('navigation', 4)
                    ->where('navigation.0.label', 'Utama')
                    ->where('navigation.1.label', 'Core & Keamanan')
                    ->where('navigation.2.label', 'Master Data')
                    ->has('navigation.2.items.0.items', 5)
                    ->where('navigation.3.label', 'Modul ERP');
            });

        $staff = User::query()->create([
            'code' => 'STAFF01',
            'name' => 'Staff Operasional',
            'email' => 'staff@triatama.id',
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);
        $staff->assignRole('staff');

        $this->actingAs($staff)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];
                $navigation = $props['navigation'];

                $allTitles = [];
                foreach ($navigation as $group) {
                    foreach ($group['items'] as $item) {
                        $allTitles[] = $item['title'];
                        foreach ($item['items'] ?? [] as $sub) {
                            $allTitles[] = $sub['title'];
                        }
                    }
                }

                $this->assertContains('Beranda', $allTitles);
                $this->assertContains('Keamanan & 2FA', $allTitles);
                $this->assertContains('Ringkasan Master', $allTitles);

                $this->assertNotContains('Pengguna', $allTitles);
                $this->assertNotContains('Role & Permission', $allTitles);
                $this->assertNotContains('Menu Sidebar', $allTitles);
                $this->assertNotContains('Accounting', $allTitles);
            });
    }

    public function test_menu_crud_updates_shared_sidebar_immediately(): void
    {
        $this->seed(CoreSeeder::class);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();

        $this->actingAs($superAdmin)
            ->post('/core/menus', [
                'parent_id' => null,
                'group_label' => 'Laporan Khusus',
                'group_order' => 50,
                'title' => 'Rekap Harian',
                'url' => '/accounting',
                'icon' => 'file-text',
                'permission_name' => 'accounting.view',
                'sort_order' => 10,
                'is_active' => true,
            ])
            ->assertRedirect(route('core.menus.index'));

        $menu = Menu::query()->where('title', 'Rekap Harian')->firstOrFail();

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $groups = collect($page->toArray()['props']['navigation']);
                $this->assertTrue($groups->contains('label', 'Laporan Khusus'));
            });

        $this->actingAs($superAdmin)
            ->patch("/core/menus/{$menu->id}/toggle")
            ->assertRedirect(route('core.menus.index'));

        $this->assertFalse($menu->fresh()->is_active);

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $groups = collect($page->toArray()['props']['navigation']);
                $this->assertFalse($groups->contains('label', 'Laporan Khusus'));
            });

        $this->actingAs($superAdmin)
            ->delete("/core/menus/{$menu->id}")
            ->assertRedirect(route('core.menus.index'));

        $this->assertDatabaseMissing('core_menus', ['id' => $menu->id]);
    }

    public function test_role_and_permission_crud_and_super_admin_protection(): void
    {
        $this->seed(CoreSeeder::class);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();

        $this->actingAs($superAdmin)
            ->post('/core/permissions', ['name' => 'accounting.journals.post'])
            ->assertRedirect(route('core.roles.index'));

        $this->assertDatabaseHas('permissions', ['name' => 'accounting.journals.post']);

        $this->actingAs($superAdmin)
            ->post('/core/roles', [
                'name' => 'branch-auditor',
                'permissions' => ['master.view', 'accounting.journals.post'],
            ])
            ->assertRedirect(route('core.roles.index'));

        $role = Role::query()->where('name', 'branch-auditor')->firstOrFail();
        $this->assertTrue($role->hasPermissionTo('accounting.journals.post'));

        $this->actingAs($superAdmin)
            ->put("/core/roles/{$role->id}", [
                'name' => 'branch-auditor',
                'permissions' => ['master.view'],
            ])
            ->assertRedirect(route('core.roles.index'));

        $this->assertFalse($role->fresh()->hasPermissionTo('accounting.journals.post'));

        $superAdminRole = Role::query()->where('name', 'super-admin')->firstOrFail();
        $this->actingAs($superAdmin)
            ->delete("/core/roles/{$superAdminRole->id}")
            ->assertSessionHas('error');

        $this->assertDatabaseHas('roles', ['id' => $superAdminRole->id]);

        $this->actingAs($superAdmin)
            ->delete("/core/roles/{$role->id}")
            ->assertRedirect(route('core.roles.index'));

        $this->assertDatabaseMissing('roles', ['id' => $role->id]);
    }

    public function test_user_crud_and_self_delete_protection(): void
    {
        $this->seed([CoreSeeder::class, MasterSeeder::class]);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();
        $company = Company::query()->where('code', 'ARTAMA')->firstOrFail();
        $branch = Branch::query()->where('code', 'ARSBY')->firstOrFail();

        $this->actingAs($superAdmin)
            ->post('/core/users', [
                'code' => 'ACC01',
                'name' => 'Staf Accounting',
                'email' => 'acc01@triatama.id',
                'password' => 'secret1234',
                'phone' => '08123456789',
                'division' => 'Accounting',
                'position' => 'Staff',
                'default_company_id' => $company->id,
                'default_branch_id' => $branch->id,
                'is_active' => true,
                'roles' => ['acc-staff'],
            ])
            ->assertRedirect(route('core.users.index'));

        $created = User::query()->where('email', 'acc01@triatama.id')->firstOrFail();
        $this->assertSame('ACC01', $created->code);
        $this->assertTrue($created->hasRole('acc-staff'));

        $this->actingAs($superAdmin)
            ->put("/core/users/{$created->id}", [
                'code' => 'ACC01',
                'name' => 'Staf Accounting Senior',
                'email' => 'acc01@triatama.id',
                'phone' => '08123456789',
                'division' => 'Accounting',
                'position' => 'Senior Staff',
                'default_company_id' => $company->id,
                'default_branch_id' => $branch->id,
                'is_active' => true,
                'roles' => ['acc-manager'],
            ])
            ->assertRedirect(route('core.users.index'));

        $this->assertTrue($created->fresh()->hasRole('acc-manager'));

        $this->actingAs($superAdmin)
            ->delete("/core/users/{$superAdmin->id}")
            ->assertSessionHas('error');

        $this->assertDatabaseHas('users', ['id' => $superAdmin->id]);

        $this->actingAs($superAdmin)
            ->delete("/core/users/{$created->id}")
            ->assertRedirect(route('core.users.index'));

        $this->assertDatabaseMissing('users', ['id' => $created->id]);
    }

    public function test_master_companies_branches_departments_and_bank_accounts_crud(): void
    {
        $this->seed(CoreSeeder::class);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();

        $this->actingAs($superAdmin)
            ->get('/master')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('modules/master/index'));

        // Company CRUD
        $this->actingAs($superAdmin)
            ->post('/master/companies', [
                'code' => 'TESTPT',
                'name' => 'Test Entitas',
                'legal_name' => 'PT. Test Entitas Nusantara',
                'npwp' => '01.234.567.8-901.000',
                'legacy_prefix' => 'testpt',
                'is_active' => true,
            ])
            ->assertRedirect(route('master.companies.index'));

        $company = Company::query()->where('code', 'TESTPT')->firstOrFail();

        // Branch CRUD
        $this->actingAs($superAdmin)
            ->post('/master/branches', [
                'company_id' => $company->id,
                'code' => 'TESTSBY',
                'name' => 'Test - Surabaya',
                'tax_mode' => 'tax',
                'is_active' => true,
            ])
            ->assertRedirect(route('master.branches.index'));

        $branch = Branch::query()->where('code', 'TESTSBY')->firstOrFail();

        // Company with branches cannot be deleted
        $this->actingAs($superAdmin)
            ->delete("/master/companies/{$company->id}")
            ->assertSessionHas('error');

        $this->assertDatabaseHas('master_companies', ['id' => $company->id]);

        // Department CRUD
        $this->actingAs($superAdmin)
            ->post('/master/departments', [
                'company_id' => $company->id,
                'code' => 'AUDIT',
                'name' => 'Internal Audit',
                'description' => 'Pemeriksaan kepatuhan internal',
                'is_active' => true,
            ])
            ->assertRedirect(route('master.departments.index'));

        $department = Department::query()->where('code', 'AUDIT')->firstOrFail();

        // Bank Account CRUD
        $this->actingAs($superAdmin)
            ->post('/master/bank-accounts', [
                'company_id' => $company->id,
                'branch_id' => $branch->id,
                'code' => 'BCA-TEST-01',
                'account_type' => 'bank',
                'bank_name' => 'Bank Central Asia',
                'account_number' => '8880012345',
                'account_holder' => 'PT. Test Entitas Nusantara',
                'currency' => 'IDR',
                'is_active' => true,
            ])
            ->assertRedirect(route('master.bank-accounts.index'));

        $bankAccount = BankAccount::query()->where('code', 'BCA-TEST-01')->firstOrFail();

        // Branch with bank account cannot be deleted
        $this->actingAs($superAdmin)
            ->delete("/master/branches/{$branch->id}")
            ->assertSessionHas('error');

        // Clean cascade removal in reverse order
        $this->actingAs($superAdmin)
            ->delete("/master/bank-accounts/{$bankAccount->id}")
            ->assertRedirect(route('master.bank-accounts.index'));

        $this->actingAs($superAdmin)
            ->delete("/master/departments/{$department->id}")
            ->assertRedirect(route('master.departments.index'));

        $this->actingAs($superAdmin)
            ->delete("/master/branches/{$branch->id}")
            ->assertRedirect(route('master.branches.index'));

        $this->actingAs($superAdmin)
            ->delete("/master/companies/{$company->id}")
            ->assertRedirect(route('master.companies.index'));

        $this->assertDatabaseMissing('master_companies', ['id' => $company->id]);
    }
}
