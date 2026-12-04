<?php

namespace Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesController extends Controller
{
    public function index(Request $request): Response
    {
        $roles = Role::query()
            ->where('guard_name', 'web')
            ->with('permissions:id,name')
            ->withCount('users')
            ->orderByRaw("CASE WHEN name = 'super-admin' THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->get()
            ->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'users_count' => (int) $role->users_count,
                'permissions' => $role->permissions->pluck('name')->sort()->values()->all(),
                'is_system' => $role->name === 'super-admin',
            ])
            ->values()
            ->all();

        $permissions = Permission::query()
            ->where('guard_name', 'web')
            ->orderBy('name')
            ->pluck('name')
            ->values()
            ->all();

        return Inertia::render('modules/core/roles/index', [
            'roles' => $roles,
            'permissions' => $permissions,
            'canManage' => (bool) $request->user()?->can('core.roles.manage'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:80',
                'regex:/^[a-z0-9\-_]+$/',
                Rule::unique('roles', 'name')->where('guard_name', 'web'),
            ],
            'permissions' => ['array'],
            'permissions.*' => ['string', Rule::exists('permissions', 'name')->where('guard_name', 'web')],
        ]);

        $role = Role::create([
            'name' => strtolower(trim($validated['name'])),
            'guard_name' => 'web',
        ]);

        $role->syncPermissions($validated['permissions'] ?? []);
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return redirect()
            ->route('core.roles.index')
            ->with('success', "Role {$role->name} berhasil ditambahkan.");
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:80',
                'regex:/^[a-z0-9\-_]+$/',
                Rule::unique('roles', 'name')->where('guard_name', 'web')->ignore($role->id),
            ],
            'permissions' => ['array'],
            'permissions.*' => ['string', Rule::exists('permissions', 'name')->where('guard_name', 'web')],
        ]);

        $targetName = strtolower(trim($validated['name']));

        if ($role->name === 'super-admin' && $targetName !== 'super-admin') {
            return back()->with('error', 'Nama role super-admin tidak dapat diubah.');
        }

        $role->update(['name' => $targetName]);

        if ($role->name === 'super-admin') {
            $allPermissions = Permission::query()->where('guard_name', 'web')->pluck('name')->all();
            $role->syncPermissions($allPermissions);
        } else {
            $role->syncPermissions($validated['permissions'] ?? []);
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return redirect()
            ->route('core.roles.index')
            ->with('success', "Role {$role->name} berhasil diperbarui.");
    }

    public function destroy(Role $role): RedirectResponse
    {
        if ($role->name === 'super-admin') {
            return back()->with('error', 'Role sistem super-admin tidak dapat dihapus.');
        }

        if ($role->users()->exists()) {
            return back()->with('error', "Role {$role->name} masih digunakan oleh pengguna. Lepaskan role dari pengguna terlebih dahulu.");
        }

        $name = $role->name;
        $role->delete();
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return redirect()
            ->route('core.roles.index')
            ->with('success', "Role {$name} berhasil dihapus.");
    }

    public function storePermission(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:120',
                'regex:/^[a-z0-9._\-]+$/',
                Rule::unique('permissions', 'name')->where('guard_name', 'web'),
            ],
        ]);

        $permission = Permission::create([
            'name' => strtolower(trim($validated['name'])),
            'guard_name' => 'web',
        ]);

        $superAdmin = Role::query()->where('name', 'super-admin')->where('guard_name', 'web')->first();
        if ($superAdmin) {
            $superAdmin->givePermissionTo($permission);
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return redirect()
            ->route('core.roles.index')
            ->with('success', "Permission {$permission->name} berhasil ditambahkan.");
    }
}
