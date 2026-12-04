<?php

namespace Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Core\Models\Menu;
use Modules\Core\Services\MenuTreeService;
use Spatie\Permission\Models\Permission;

class MenusController extends Controller
{
    public function __construct(
        private readonly MenuTreeService $menuTreeService
    ) {}

    public function index(Request $request): Response
    {
        $menus = Menu::query()
            ->with('parent:id,title,group_label,group_order')
            ->withCount('children')
            ->orderBy('group_order')
            ->orderByRaw('CASE WHEN parent_id IS NULL THEN 0 ELSE 1 END')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (Menu $menu) => [
                'id' => $menu->id,
                'parent_id' => $menu->parent_id,
                'parent_title' => $menu->parent?->title,
                'group_label' => $menu->group_label,
                'group_order' => $menu->group_order,
                'title' => $menu->title,
                'url' => $menu->url,
                'icon' => $menu->icon,
                'permission_name' => $menu->permission_name,
                'badge' => $menu->badge,
                'sort_order' => $menu->sort_order,
                'is_active' => $menu->is_active,
                'children_count' => (int) $menu->children_count,
            ])
            ->values()
            ->all();

        $parentOptions = Menu::query()
            ->whereNull('parent_id')
            ->orderBy('group_order')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['id', 'title', 'group_label', 'group_order'])
            ->map(fn (Menu $menu) => [
                'id' => $menu->id,
                'title' => $menu->title,
                'group_label' => $menu->group_label,
                'group_order' => $menu->group_order,
            ])
            ->values()
            ->all();

        $groupLabels = Menu::query()
            ->select('group_label')
            ->distinct()
            ->orderBy('group_label')
            ->pluck('group_label')
            ->values()
            ->all();

        $permissions = Permission::query()
            ->where('guard_name', 'web')
            ->orderBy('name')
            ->pluck('name')
            ->values()
            ->all();

        return Inertia::render('modules/core/menus/index', [
            'menus' => $menus,
            'parentOptions' => $parentOptions,
            'groupLabels' => $groupLabels,
            'permissions' => $permissions,
            'canManage' => (bool) $request->user()?->can('core.menus.manage'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateMenu($request);

        $data = $this->prepareMenuPayload($validated);
        $menu = Menu::query()->create($data);
        $this->menuTreeService->clearCache();

        return redirect()
            ->route('core.menus.index')
            ->with('success', "Menu {$menu->title} berhasil ditambahkan.");
    }

    public function update(Request $request, Menu $menu): RedirectResponse
    {
        $validated = $this->validateMenu($request, $menu);

        if (! empty($validated['parent_id']) && $menu->children()->exists()) {
            return back()->with('error', 'Menu yang memiliki submenu tidak dapat dijadikan submenu (maksimal 2 level).');
        }

        $data = $this->prepareMenuPayload($validated);
        $menu->update($data);

        if ($menu->parent_id === null) {
            Menu::query()
                ->where('parent_id', $menu->id)
                ->update([
                    'group_label' => $menu->group_label,
                    'group_order' => $menu->group_order,
                ]);
        }

        $this->menuTreeService->clearCache();

        return redirect()
            ->route('core.menus.index')
            ->with('success', "Menu {$menu->title} berhasil diperbarui.");
    }

    public function toggle(Menu $menu): RedirectResponse
    {
        $menu->update(['is_active' => ! $menu->is_active]);
        $this->menuTreeService->clearCache();

        $stateLabel = $menu->is_active ? 'diaktifkan' : 'dinonaktifkan';

        return redirect()
            ->route('core.menus.index')
            ->with('success', "Menu {$menu->title} berhasil {$stateLabel}.");
    }

    public function destroy(Menu $menu): RedirectResponse
    {
        if ($menu->children()->exists()) {
            return back()->with('error', "Menu {$menu->title} masih memiliki submenu. Hapus atau pindahkan submenu terlebih dahulu.");
        }

        $title = $menu->title;
        $menu->delete();
        $this->menuTreeService->clearCache();

        return redirect()
            ->route('core.menus.index')
            ->with('success', "Menu {$title} berhasil dihapus.");
    }

    /**
     * @return array<string, mixed>
     */
    private function validateMenu(Request $request, ?Menu $current = null): array
    {
        $parentRule = Rule::exists('core_menus', 'id')->whereNull('parent_id');
        if ($current) {
            $parentRule->whereNot('id', $current->id);
        }

        return $request->validate([
            'parent_id' => ['nullable', 'integer', $parentRule],
            'group_label' => ['required', 'string', 'max:80'],
            'group_order' => ['required', 'integer', 'min:0', 'max:9999'],
            'title' => ['required', 'string', 'max:100'],
            'url' => ['required', 'string', 'max:200'],
            'icon' => ['nullable', 'string', 'max:60'],
            'permission_name' => ['nullable', 'string', 'max:120'],
            'badge' => ['nullable', 'string', 'max:30'],
            'sort_order' => ['required', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['boolean'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function prepareMenuPayload(array $validated): array
    {
        $parentId = ! empty($validated['parent_id']) ? (int) $validated['parent_id'] : null;
        $groupLabel = trim((string) $validated['group_label']);
        $groupOrder = (int) $validated['group_order'];

        if ($parentId !== null) {
            $parent = Menu::query()->find($parentId);
            if ($parent) {
                $groupLabel = $parent->group_label;
                $groupOrder = $parent->group_order;
            }
        }

        return [
            'parent_id' => $parentId,
            'group_label' => $groupLabel,
            'group_order' => $groupOrder,
            'title' => trim((string) $validated['title']),
            'url' => trim((string) $validated['url']),
            'icon' => isset($validated['icon']) && trim((string) $validated['icon']) !== '' ? trim((string) $validated['icon']) : null,
            'permission_name' => isset($validated['permission_name']) && trim((string) $validated['permission_name']) !== '' ? trim((string) $validated['permission_name']) : null,
            'badge' => isset($validated['badge']) && trim((string) $validated['badge']) !== '' ? trim((string) $validated['badge']) : null,
            'sort_order' => (int) $validated['sort_order'],
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ];
    }
}
