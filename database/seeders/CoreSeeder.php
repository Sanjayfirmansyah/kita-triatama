<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class CoreSeeder extends Seeder
{
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $permissions = [
            'core.users.view',
            'core.users.manage',
            'core.roles.view',
            'core.roles.manage',
            'core.menus.view',
            'core.menus.manage',
            'master.view',
            'master.companies.view',
            'master.companies.manage',
            'master.branches.view',
            'master.branches.manage',
            'master.departments.view',
            'master.departments.manage',
            'master.bank_accounts.view',
            'master.bank_accounts.manage',
            'accounting.view',
            'accounting.coa.view',
            'accounting.coa.manage',
            'accounting.beginning_balance.view',
            'accounting.beginning_balance.manage',
            'accounting.reports.view',
            'accounting.journals.manage',
            'hrga.view',
            'hse.view',
            'transport.view',
            'warehouse.view',
            'marketing.view',
            'production.view',
            'it.view',
        ];

        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        $rolePermissions = [
            'super-admin' => $permissions,
            'admin' => [
                'core.users.view',
                'core.users.manage',
                'core.roles.view',
                'core.roles.manage',
                'core.menus.view',
                'core.menus.manage',
                'master.view',
                'master.companies.view',
                'master.companies.manage',
                'master.branches.view',
                'master.branches.manage',
                'master.departments.view',
                'master.departments.manage',
                'master.bank_accounts.view',
                'master.bank_accounts.manage',
            ],
            'director' => [
                'master.view',
                'master.companies.view',
                'master.branches.view',
                'master.departments.view',
                'master.bank_accounts.view',
                'accounting.view',
                'accounting.coa.view',
                'accounting.beginning_balance.view',
                'accounting.reports.view',
                'hrga.view',
                'hse.view',
                'transport.view',
                'warehouse.view',
                'marketing.view',
                'production.view',
                'it.view',
            ],
            'acc-manager' => [
                'accounting.view',
                'accounting.coa.view',
                'accounting.coa.manage',
                'accounting.beginning_balance.view',
                'accounting.beginning_balance.manage',
                'accounting.reports.view',
                'accounting.journals.manage',
                'master.view',
                'master.companies.view',
                'master.branches.view',
                'master.bank_accounts.view',
                'master.bank_accounts.manage',
            ],
            'acc-staff' => [
                'accounting.view',
                'accounting.coa.view',
                'accounting.coa.manage',
                'accounting.beginning_balance.view',
                'accounting.reports.view',
                'master.view',
                'master.companies.view',
                'master.branches.view',
                'master.bank_accounts.view',
            ],
            'finance-cashier' => [
                'accounting.view',
                'accounting.coa.view',
                'accounting.reports.view',
                'master.view',
                'master.bank_accounts.view',
            ],
            'staff' => [
                'master.view',
            ],
        ];

        $superAdminRole = null;

        foreach ($rolePermissions as $roleName => $assignedPermissions) {
            $role = Role::findOrCreate($roleName, 'web');
            $role->syncPermissions($assignedPermissions);

            if ($roleName === 'super-admin') {
                $superAdminRole = $role;
            }
        }

        $superAdmin = User::query()->updateOrCreate(
            ['email' => 'superadmin@triatama.id'],
            [
                'code' => 'SUPERADMIN',
                'name' => 'Super Admin',
                'password' => Hash::make('12345678'),
                'email_verified_at' => now(),
                'is_active' => true,
            ]
        );

        if ($superAdminRole) {
            $superAdmin->syncRoles([$superAdminRole]);
        }

        $this->call([
            MenuSeeder::class,
        ]);
    }
}
