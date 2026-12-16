<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Modules\Core\Models\Menu;
use Modules\Core\Services\MenuTreeService;

class AccountingMonitoringMenuSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $accounting = Menu::query()
                ->whereNull('parent_id')
                ->where('url', '/accounting')
                ->lockForUpdate()
                ->first();

            if (! $accounting) {
                return;
            }

            $monitoring = $this->saveMenu($accounting, 'Monitoring', '#', 40);
            $this->saveMenu($monitoring, 'Jurnal', '/accounting/monitoring/journals', 10);
            $neraca = $this->saveMenu($monitoring, 'Neraca', '#', 20);

            $this->saveMenu($neraca, 'Neraca Saldo', '/accounting/reports/trial-balance', 10, $accounting);
            $this->saveMenu($neraca, 'Neraca Lajur', '/accounting/reports/worksheet', 20, $accounting);
            $this->saveMenu($neraca, 'Neraca %', '/accounting/reports/balance-sheet', 30, $accounting);
        });

        app(MenuTreeService::class)->clearCache();
    }

    private function saveMenu(Menu $parent, string $title, string $url, int $order, ?Menu $oldParent = null): Menu
    {
        $menu = $parent->children()->firstWhere($url === '#' ? 'title' : 'url', $url === '#' ? $title : $url)
            ?? $oldParent?->children()->firstWhere('url', $url)
            ?? new Menu([
                'url' => $url,
                'permission_name' => 'accounting.reports.view',
                'is_active' => true,
            ]);

        $menu->fill([
            'parent_id' => $parent->id,
            'group_label' => $parent->group_label,
            'group_order' => $parent->group_order,
            'title' => $title,
            'sort_order' => $order,
        ])->save();

        return $menu;
    }
}
