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
            'master.view',
            'accounting.view',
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

        $superAdminRole = Role::findOrCreate('super-admin', 'web');
        Role::findOrCreate('admin', 'web');
        Role::findOrCreate('staff', 'web');

        $superAdminRole->syncPermissions($permissions);

        $superAdmin = User::query()->updateOrCreate(
            ['email' => 'superadmin@triatama.id'],
            [
                'name' => 'Super Admin',
                'password' => Hash::make('12345678'),
                'email_verified_at' => now(),
            ]
        );

        $superAdmin->syncRoles([$superAdminRole]);
    }
}
