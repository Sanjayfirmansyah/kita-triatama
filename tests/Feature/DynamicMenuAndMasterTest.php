<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\AccountingMonitoringMenuSeeder;
use Database\Seeders\CoreSeeder;
use Database\Seeders\MasterSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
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

    public function test_accounting_bank_uses_w131_master_and_journal_permissions(): void
    {
        $this->seed(CoreSeeder::class);
        config([
            'services.w131.base_url' => 'https://w131.example.test',
            'services.w131.journals_token' => 'read-token',
            'services.w131.journals_write_token' => 'write-token',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://w131.example.test/api/v1/bank-journals/options' => Http::response([
                'data' => ['banks' => [['id' => 5, 'coa_id' => 31, 'coa_code' => '10110']], 'branches' => []],
            ]),
            'https://w131.example.test/api/v1/bank-journals/destinations?*' => Http::response([
                'data' => [['id' => 'vendor:11', 'name' => 'Vendor Contoh']],
            ]),
            'https://w131.example.test/api/v1/bank-journals' => Http::sequence()
                ->push(['message' => 'Total debit dan kredit harus sama.'], 422)
                ->push(['data' => ['id' => 32, 'code' => '261216-001', 'status' => 'draft', 'created' => true]], 201),
        ]);
        $viewer = User::factory()->create();
        $viewer->givePermissionTo('accounting.view');
        $this->actingAs($viewer)->get('/accounting/bank')->assertForbidden();

        $viewer->givePermissionTo('master.bank_accounts.view');
        $this->actingAs($viewer)
            ->get('/accounting/bank')
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('modules/accounting/bank/index')
                    ->where('options.banks.0.coa_code', '10110')
                    ->where('canCreate', false);

                $groups = collect($page->toArray()['props']['navigation']);
                $accounting = collect($groups->firstWhere('label', 'Modul ERP')['items'])->firstWhere('title', 'Accounting');
                $bank = collect($accounting['items'])->firstWhere('title', 'Bank');
                $this->assertSame('/accounting/bank', $bank['url']);
            });
        $this->post('/accounting/bank')->assertForbidden();

        $viewer->givePermissionTo('accounting.journals.manage');
        $this->getJson('/accounting/bank/destinations?q=Contoh')->assertOk()->assertJsonPath('data.0.id', 'vendor:11');
        $payload = [
            'request_id' => '3fb90e86-dd03-44c9-95af-be9ef77847c1', 'side' => 'D', 'bank_id' => 5,
            'bank_coa_id' => 31, 'branch_id' => 2, 'date' => '2026-12-16', 'division' => 'FINANCE',
            'destination' => 'vendor:11', 'description' => 'Penerimaan pembayaran', 'bank_amount' => '140.50',
            'lines' => [['coa_id' => 70, 'side' => 'C', 'amount' => '140.50']],
        ];
        $this->postJson('/accounting/bank', array_replace($payload, ['bank_amount' => '140.00']))
            ->assertUnprocessable()->assertJsonPath('message', 'Total debit dan kredit harus sama.');
        $this->postJson('/accounting/bank', $payload)->assertOk()->assertJsonPath('data.status', 'draft');
        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->hasHeader('Authorization', 'Bearer write-token') && $request->data() === $payload);
        $this->assertDatabaseHas('activity_log', ['description' => 'w131_bank_journal_created', 'causer_id' => $viewer->id]);
    }

    public function test_accounting_monitoring_nests_existing_reports_and_respects_permissions(): void
    {
        $this->seed(CoreSeeder::class);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();
        $accounting = Menu::query()->whereNull('parent_id')->firstWhere('url', '/accounting');
        $trialBalance = Menu::query()->firstWhere('url', '/accounting/reports/trial-balance');
        $trialBalance->update(['parent_id' => $accounting->id]);

        $this->seed(AccountingMonitoringMenuSeeder::class);
        $this->seed(AccountingMonitoringMenuSeeder::class);

        $this->assertSame(1, Menu::query()->where('url', $trialBalance->url)->count());
        $this->assertSame('Neraca', $trialBalance->fresh()->parent->title);

        config(['services.w131.base_url' => 'https://w131.example.test', 'services.w131.journals_token' => 'test-token']);
        Http::preventStrayRequests();
        Http::fake([
            'https://w131.example.test/api/v1/journals?*' => Http::response([
                'data' => [[
                    'id' => 7,
                    'company' => 'PT Triata',
                    'branch' => 'Cabang Surabaya',
                    'code' => 'JRN-001',
                    'date' => '2026-12-16',
                    'subject' => 'INV-001',
                    'name' => 'Pencatatan invoice penjualan',
                    'status' => 'posting',
                    'acc_journal_lines' => [['debet' => '12500.00'], ['credit' => '12500.00']],
                ]],
                'page' => 1,
                'last_page' => 2,
                'journal_types' => ['Invoice', 'Invoice Masuk'],
            ]),
            'https://w131.example.test/api/v1/journals/parties?*' => Http::response([
                'data' => [['id' => 11, 'code' => 'C-11', 'name' => 'Customer Contoh']],
            ]),
        ]);

        $this->actingAs($superAdmin)
            ->get('/accounting/monitoring/journals?customer_id=11&vendor_id=4&branch_id=2&invoice_no=INV-001&journal_type=Invoice&date_from=2026-12-01&date_to=2026-12-31')
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('modules/accounting/monitoring/journals')
                    ->has('journals.data', 1)
                    ->where('journals.data.0.number', 'JRN-001')
                    ->where('journals.data.0.company', 'PT Triata')
                    ->where('journals.data.0.branch', 'Cabang Surabaya')
                    ->where('journals.data.0.name', 'Pencatatan invoice penjualan')
                    ->where('journals.data.0.debit', '12500.0000')
                    ->where('journalTypes', ['Invoice', 'Invoice Masuk'])
                    ->where('filters.customer_id', 11)
                    ->where('journals.next_page_url', route('accounting.monitoring.journals', [
                        'customer_id' => 11, 'vendor_id' => 4, 'branch_id' => 2, 'invoice_no' => 'INV-001',
                        'journal_type' => 'Invoice', 'date_from' => '2026-12-01', 'date_to' => '2026-12-31', 'page' => 2,
                    ]));
                $groups = collect($page->toArray()['props']['navigation']);
                $accounting = collect($groups->firstWhere('label', 'Modul ERP')['items'])
                    ->firstWhere('title', 'Accounting');
                $monitoring = collect($accounting['items'])->firstWhere('title', 'Monitoring');

                $this->assertSame(['Jurnal', 'Neraca'], array_column($monitoring['items'], 'title'));
                $this->assertSame(
                    ['Neraca Saldo', 'Neraca Lajur', 'Neraca %'],
                    array_column($monitoring['items'][1]['items'], 'title'),
                );
            });

        Http::assertSent(function ($request) {
            parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

            return $request->hasHeader('Authorization', 'Bearer test-token')
                && $query === [
                    'customer_id' => '11', 'vendor_id' => '4', 'branch_id' => '2', 'invoice_no' => 'INV-001',
                    'journal_type' => 'Invoice', 'date_from' => '2026-12-01', 'date_to' => '2026-12-31',
                    'view' => 'monitoring', 'page' => '1', 'limit' => '25',
                ];
        });
        $this->getJson('/accounting/monitoring/journals/parties?type=customer&q=Contoh')
            ->assertOk()->assertJsonPath('data.0.name', 'Customer Contoh');
        Http::assertSent(function ($request) {
            parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

            return $query === ['type' => 'customer', 'q' => 'Contoh'];
        });

        $viewer = User::factory()->create();
        $viewer->givePermissionTo('accounting.view');
        $this->actingAs($viewer)->get('/accounting/monitoring/journals')->assertForbidden();
        $this->actingAs($viewer)->getJson('/accounting/monitoring/journals/parties?type=vendor')->assertForbidden();
        $this->actingAs($viewer)->get('/accounting')->assertOk()
            ->assertInertia(function (Assert $page) {
                $groups = collect($page->toArray()['props']['navigation']);
                $accounting = collect($groups->firstWhere('label', 'Modul ERP')['items'])
                    ->firstWhere('title', 'Accounting');

                $this->assertNotContains('Monitoring', array_column($accounting['items'], 'title'));
            });
    }

    public function test_journal_detail_and_updates_use_separate_w131_credentials_and_permissions(): void
    {
        $this->seed(CoreSeeder::class);
        config([
            'services.w131.base_url' => 'https://w131.example.test',
            'services.w131.journals_token' => 'read-token',
            'services.w131.journals_write_token' => 'write-token',
        ]);
        Http::preventStrayRequests();
        $path = '/accounting/monitoring/journals/7';
        $detail = ['id' => 7, 'editable' => true, 'revision' => str_repeat('a', 64)];
        $payload = [
            'revision' => $detail['revision'],
            'lines' => [
                ['id' => 12, 'coa_id' => 8, 'debit' => '210.0001', 'credit' => '0'],
                ['coa_id' => 9, 'debit' => '0', 'credit' => '200.0001'],
                ['coa_id' => 9, 'debit' => '0', 'credit' => '10'],
            ],
        ];
        $base = 'https://w131.example.test/api/v1/journals/7';
        Http::fake([
            $base.'/accounts?*' => Http::response(['data' => [['id' => 8, 'code' => '1101', 'name' => 'Kas']]]),
            $base => fn ($request) => Http::response($request->method() === 'PATCH'
                ? [
                    'data' => $detail,
                    'changed_line_ids' => [12, 14, 15, 13],
                    'added_line_ids' => [14, 15],
                    'removed_line_ids' => [13],
                ]
                : ['data' => $detail]),
        ]);

        $viewer = User::factory()->create();
        $viewer->givePermissionTo('accounting.reports.view');
        $this->actingAs($viewer)->getJson($path)->assertOk()->assertJsonPath('data.editable', false);
        $this->actingAs($viewer)->patchJson($path, $payload)->assertForbidden();
        $this->actingAs($viewer)->getJson($path.'/accounts?q=Kas')->assertForbidden();

        $manager = User::factory()->create();
        $manager->assignRole('acc-manager');
        $this->actingAs($manager)->getJson($path)->assertOk()->assertJsonPath('data.editable', true);
        $this->actingAs($manager)->getJson($path.'/accounts?q=Kas')->assertOk()->assertJsonPath('data.0.id', 8);
        $this->actingAs($manager)->patchJson($path, $payload)->assertOk()->assertJsonPath('data.id', 7);

        Http::assertSent(fn ($request) => $request->method() === 'PATCH' && $request->url() === $base
            && $request->hasHeader('Authorization', 'Bearer write-token') && $request->data() === $payload);
        Http::assertSent(fn ($request) => $request->method() === 'GET' && $request->url() === $base
            && $request->hasHeader('Authorization', 'Bearer read-token'));
        $this->assertDatabaseHas('activity_log', [
            'description' => 'w131_journal_updated',
            'causer_id' => $manager->id,
            'properties->w131_added_line_ids[0]' => 14,
            'properties->w131_removed_line_ids[0]' => 13,
        ]);
    }

    public function test_bulk_journal_posting_requires_manage_permission_and_audits_changed_journals(): void
    {
        $this->seed(CoreSeeder::class);
        config([
            'services.w131.base_url' => 'https://w131.example.test',
            'services.w131.journals_token' => 'read-token',
            'services.w131.journals_write_token' => 'write-token',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'https://w131.example.test/api/v1/journals/posting' => Http::sequence()
                ->push(['message' => 'Jurnal JRN-007 harus seimbang.'], 422)
                ->push(['data' => ['posted_ids' => [7, 8], 'already_posted_ids' => [], 'posting_date' => '2026-12-16']]),
        ]);
        $path = '/accounting/monitoring/journals/posting';
        $payload = ['journals' => [
            ['id' => 7, 'revision' => str_repeat('a', 64)],
            ['id' => 8, 'revision' => str_repeat('b', 64)],
        ]];

        $viewer = User::factory()->create();
        $viewer->givePermissionTo('accounting.reports.view');
        $this->actingAs($viewer)->postJson($path, $payload)->assertForbidden();
        Http::assertNothingSent();

        $manager = User::factory()->create();
        $manager->assignRole('acc-manager');
        $this->actingAs($manager)->postJson($path, $payload)->assertUnprocessable()
            ->assertJsonPath('message', 'Jurnal JRN-007 harus seimbang.');
        $this->assertDatabaseMissing('activity_log', ['description' => 'w131_journals_posted']);

        $this->postJson($path, $payload)->assertOk()
            ->assertJsonPath('data.posted_ids', [7, 8])
            ->assertJsonPath('data.posting_date', '2026-12-16');

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->hasHeader('Authorization', 'Bearer write-token') && $request->data() === $payload);
        $this->assertDatabaseHas('activity_log', [
            'description' => 'w131_journals_posted',
            'causer_id' => $manager->id,
            'properties->w131_journal_ids[0]' => 7,
            'properties->w131_journal_ids[1]' => 8,
        ]);
    }

    public function test_dynamic_sidebar_navigation_is_shared_and_filtered_by_permission(): void
    {
        $this->seed(CoreSeeder::class);

        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('dashboard/index')
                    ->has('navigation', 5)
                    ->where('navigation.0.label', 'Utama')
                    ->where('navigation.1.label', 'Core & Keamanan')
                    ->where('navigation.2.label', 'Master Data')
                    ->has('navigation.2.items.0.items', 5)
                    ->where('navigation.3.label', 'Modul ERP')
                    ->where('navigation.4.label', 'Dasboard Task IT');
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

    public function test_menu_editor_preserves_nested_groups_and_rejects_cycles(): void
    {
        $this->seed(CoreSeeder::class);
        $superAdmin = User::where('email', 'superadmin@triatama.id')->firstOrFail();
        $accounting = Menu::query()->whereNull('parent_id')->firstWhere('url', '/accounting');
        $report = Menu::query()->firstWhere('url', '/accounting/reports/trial-balance');
        $payload = array_replace($accounting->getAttributes(), ['group_label' => 'Keuangan']);

        $this->actingAs($superAdmin)
            ->put("/core/menus/{$accounting->id}", $payload)
            ->assertRedirect(route('core.menus.index'));

        $this->assertSame('Keuangan', $report->fresh()->group_label);

        $this->put("/core/menus/{$accounting->id}", array_replace($payload, ['parent_id' => $report->id]))
            ->assertSessionHasErrors('parent_id');

        $this->assertNull($accounting->fresh()->parent_id);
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
