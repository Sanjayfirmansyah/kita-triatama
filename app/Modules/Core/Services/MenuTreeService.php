<?php

namespace Modules\Core\Services;

use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Modules\Core\Models\Menu;

class MenuTreeService
{
    public const CACHE_KEY = 'core.menus.active_tree';

    /**
     * @return list<array{label: string, items: list<array<string, mixed>>}>
     */
    public function getSidebarGroupsForUser(User $user): array
    {
        /** @var Collection<int, Menu> $menus */
        $menus = Cache::remember(self::CACHE_KEY, 3600, function () {
            return Menu::query()
                ->active()
                ->orderBy('group_order')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();
        });

        $isSuperAdmin = $user->hasRole('super-admin');

        $canSee = static function (?string $permission) use ($user, $isSuperAdmin): bool {
            if ($isSuperAdmin || $permission === null || $permission === '') {
                return true;
            }

            return $user->can($permission);
        };

        $menusByParent = $menus->groupBy('parent_id');

        $grouped = [];

        foreach ($menusByParent->get('', collect()) as $item) {
            $builtItem = $this->buildItem($item, $menusByParent, $canSee);
            if ($builtItem === null) {
                continue;
            }

            $label = $item->group_label;

            if (! isset($grouped[$label])) {
                $grouped[$label] = [
                    'order' => $item->group_order,
                    'label' => $label,
                    'items' => [],
                ];
            } else {
                $grouped[$label]['order'] = min($grouped[$label]['order'], $item->group_order);
            }

            $grouped[$label]['items'][] = $builtItem;
        }

        uasort($grouped, fn (array $a, array $b) => $a['order'] <=> $b['order']);

        return array_values(array_map(
            fn (array $group) => [
                'label' => $group['label'],
                'items' => $group['items'],
            ],
            $grouped
        ));
    }

    private function buildItem(Menu $menu, Collection $menusByParent, callable $canSee): ?array
    {
        if (! $canSee($menu->permission_name)) {
            return null;
        }

        $children = $menusByParent->get($menu->id, collect());
        $visibleChildren = $children
            ->map(fn (Menu $child) => $this->buildItem($child, $menusByParent, $canSee))
            ->filter()
            ->values()
            ->all();

        if ($visibleChildren === [] && ($children->isNotEmpty() || $menu->url === '#')) {
            return null;
        }

        $item = $menu->only(['id', 'title', 'url', 'icon', 'badge', 'permission_name']);
        if ($visibleChildren !== []) {
            $item['items'] = $visibleChildren;
        }

        return $item;
    }

    public function clearCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }
}
