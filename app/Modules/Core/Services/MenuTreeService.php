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
     * @return list<array{
     *     label: string,
     *     items: list<array{
     *         id: int,
     *         title: string,
     *         url: string,
     *         icon: ?string,
     *         badge: ?string,
     *         permission_name: ?string,
     *         items?: list<array{id: int, title: string, url: string, permission_name: ?string}>
     *     }>
     * }>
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

        $topLevel = $menus->filter(fn (Menu $menu) => $menu->parent_id === null)->values();
        $childrenByParent = $menus
            ->filter(fn (Menu $menu) => $menu->parent_id !== null)
            ->groupBy('parent_id');

        $grouped = [];

        foreach ($topLevel as $item) {
            $rawChildren = $childrenByParent->get($item->id, collect());
            $builtItem = null;

            if ($rawChildren->isNotEmpty()) {
                if (! $canSee($item->permission_name)) {
                    continue;
                }

                $visibleChildren = $rawChildren
                    ->filter(fn (Menu $child) => $canSee($child->permission_name))
                    ->map(fn (Menu $child) => [
                        'id' => $child->id,
                        'title' => $child->title,
                        'url' => $child->url,
                        'permission_name' => $child->permission_name,
                    ])
                    ->values()
                    ->all();

                if (count($visibleChildren) === 0) {
                    continue;
                }

                $builtItem = [
                    'id' => $item->id,
                    'title' => $item->title,
                    'url' => $item->url,
                    'icon' => $item->icon,
                    'badge' => $item->badge,
                    'permission_name' => $item->permission_name,
                    'items' => $visibleChildren,
                ];
            } else {
                if ($item->url === '#' || ! $canSee($item->permission_name)) {
                    continue;
                }

                $builtItem = [
                    'id' => $item->id,
                    'title' => $item->title,
                    'url' => $item->url,
                    'icon' => $item->icon,
                    'badge' => $item->badge,
                    'permission_name' => $item->permission_name,
                ];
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

    public function clearCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }
}
