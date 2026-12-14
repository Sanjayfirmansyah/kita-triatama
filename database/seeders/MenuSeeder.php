<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Core\Models\Menu;
use Modules\Core\Services\MenuTreeService;

class MenuSeeder extends Seeder
{
    public function run(): void
    {
        $topMenus = [
            // Utama
            [
                'group_label' => 'Utama',
                'group_order' => 10,
                'title' => 'Beranda',
                'url' => '/dashboard',
                'icon' => 'layout-dashboard',
                'permission_name' => null,
                'sort_order' => 10,
            ],

            // Core & Keamanan
            [
                'group_label' => 'Core & Keamanan',
                'group_order' => 20,
                'title' => 'Pengguna',
                'url' => '/core/users',
                'icon' => 'users',
                'permission_name' => 'core.users.view',
                'sort_order' => 10,
            ],
            [
                'group_label' => 'Core & Keamanan',
                'group_order' => 20,
                'title' => 'Role & Permission',
                'url' => '/core/roles',
                'icon' => 'shield',
                'permission_name' => 'core.roles.view',
                'sort_order' => 20,
            ],
            [
                'group_label' => 'Core & Keamanan',
                'group_order' => 20,
                'title' => 'Menu Sidebar',
                'url' => '/core/menus',
                'icon' => 'list-tree',
                'permission_name' => 'core.menus.view',
                'sort_order' => 30,
            ],
            [
                'group_label' => 'Core & Keamanan',
                'group_order' => 20,
                'title' => 'Keamanan & 2FA',
                'url' => '/core/security',
                'icon' => 'shield-check',
                'permission_name' => null,
                'sort_order' => 40,
            ],

            // Master Data (Parent with submenus)
            [
                'group_label' => 'Master Data',
                'group_order' => 30,
                'title' => 'Master Data',
                'url' => '/master',
                'icon' => 'database',
                'permission_name' => 'master.view',
                'sort_order' => 10,
                'children' => [
                    [
                        'title' => 'Ringkasan Master',
                        'url' => '/master',
                        'permission_name' => 'master.view',
                        'sort_order' => 10,
                    ],
                    [
                        'title' => 'Perusahaan (PT)',
                        'url' => '/master/companies',
                        'permission_name' => 'master.companies.view',
                        'sort_order' => 20,
                    ],
                    [
                        'title' => 'Cabang',
                        'url' => '/master/branches',
                        'permission_name' => 'master.branches.view',
                        'sort_order' => 30,
                    ],
                    [
                        'title' => 'Divisi & Departemen',
                        'url' => '/master/departments',
                        'permission_name' => 'master.departments.view',
                        'sort_order' => 40,
                    ],
                    [
                        'title' => 'Rekening Bank & Kas',
                        'url' => '/master/bank-accounts',
                        'permission_name' => 'master.bank_accounts.view',
                        'sort_order' => 50,
                    ],
                ],
            ],

            // Modul ERP
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'Accounting',
                'url' => '/accounting',
                'icon' => 'calculator',
                'permission_name' => 'accounting.view',
                'sort_order' => 10,
                'children' => [
                    [
                        'title' => 'Ringkasan Accounting',
                        'url' => '/accounting',
                        'permission_name' => 'accounting.view',
                        'sort_order' => 10,
                    ],
                    [
                        'title' => 'Perkiraan (COA)',
                        'url' => '/accounting/coa',
                        'permission_name' => 'accounting.coa.view',
                        'sort_order' => 20,
                    ],
                    [
                        'title' => 'Saldo Awal',
                        'url' => '/accounting/beginning-balances',
                        'permission_name' => 'accounting.beginning_balance.view',
                        'sort_order' => 30,
                    ],
                    [
                        'title' => 'Neraca (%)',
                        'url' => '/accounting/reports/balance-sheet',
                        'permission_name' => 'accounting.reports.view',
                        'sort_order' => 40,
                    ],
                    [
                        'title' => 'Neraca Saldo',
                        'url' => '/accounting/reports/trial-balance',
                        'permission_name' => 'accounting.reports.view',
                        'sort_order' => 50,
                    ],
                    [
                        'title' => 'Neraca Lajur',
                        'url' => '/accounting/reports/worksheet',
                        'permission_name' => 'accounting.reports.view',
                        'sort_order' => 60,
                    ],
                ],
            ],
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'HRGA & KPI',
                'url' => '/hrga',
                'icon' => 'user-check',
                'permission_name' => 'hrga.view',
                'sort_order' => 20,
            ],
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'HSE',
                'url' => '/hse',
                'icon' => 'hard-hat',
                'permission_name' => 'hse.view',
                'sort_order' => 30,
            ],
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'Transport',
                'url' => '/transport',
                'icon' => 'truck',
                'permission_name' => 'transport.view',
                'sort_order' => 40,
            ],
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'Warehouse',
                'url' => '/warehouse',
                'icon' => 'warehouse',
                'permission_name' => 'warehouse.view',
                'sort_order' => 50,
            ],
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'Marketing',
                'url' => '/marketing',
                'icon' => 'briefcase',
                'permission_name' => 'marketing.view',
                'sort_order' => 60,
            ],
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'Production',
                'url' => '/production',
                'icon' => 'factory',
                'permission_name' => 'production.view',
                'sort_order' => 70,
            ],
            [
                'group_label' => 'Modul ERP',
                'group_order' => 40,
                'title' => 'IT & Integrasi',
                'url' => '/it',
                'icon' => 'cpu',
                'permission_name' => 'it.view',
                'sort_order' => 80,
            ],

            // Dasboard Task IT
            [
                'group_label' => 'Dasboard Task IT',
                'group_order' => 50,
                'title' => 'Dasboard Task IT',
                'url' => '/',
                'icon' => 'folder',
                'permission_name' => null,
                'sort_order' => 10,
                'children' => [
                    [
                        'title' => 'Dasboard',
                        'url' => '/dasboardManagement',
                        'permission_name' => null,
                        'sort_order' => 10,
                    ],
                ],
            ],
        ];

        foreach ($topMenus as $item) {
            $children = $item['children'] ?? [];
            unset($item['children']);

            $parent = Menu::query()->updateOrCreate(
                [
                    'parent_id' => null,
                    'title' => $item['title'],
                    'url' => $item['url'],
                ],
                [
                    'group_label' => $item['group_label'],
                    'group_order' => $item['group_order'],
                    'icon' => $item['icon'],
                    'permission_name' => $item['permission_name'],
                    'sort_order' => $item['sort_order'],
                    'is_active' => true,
                ]
            );

            foreach ($children as $child) {
                Menu::query()->updateOrCreate(
                    [
                        'parent_id' => $parent->id,
                        'title' => $child['title'],
                        'url' => $child['url'],
                    ],
                    [
                        'group_label' => $parent->group_label,
                        'group_order' => $parent->group_order,
                        'icon' => null,
                        'permission_name' => $child['permission_name'],
                        'sort_order' => $child['sort_order'],
                        'is_active' => true,
                    ]
                );
            }
        }

        app(MenuTreeService::class)->clearCache();
    }
}
