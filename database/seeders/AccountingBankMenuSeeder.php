<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Modules\Core\Models\Menu;
use Modules\Core\Services\MenuTreeService;

class AccountingBankMenuSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $accounting = Menu::query()
                ->whereNull('parent_id')
                ->where('url', '/accounting')
                ->lockForUpdate()
                ->first();

            if ($accounting) {
                $accounting->children()->firstOrCreate(['url' => '/accounting/bank'], [
                    'title' => 'Bank',
                    'group_label' => $accounting->group_label,
                    'group_order' => $accounting->group_order,
                    'permission_name' => 'master.bank_accounts.view',
                    'sort_order' => 50,
                    'is_active' => true,
                ]);
            }
        });

        app(MenuTreeService::class)->clearCache();
    }
}
