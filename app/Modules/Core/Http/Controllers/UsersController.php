<?php

namespace Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Core\Contracts\UserDirectoryInterface;
use Modules\Master\Contracts\MasterDirectoryInterface;
use Spatie\Permission\Models\Role;

class UsersController extends Controller
{
    public function index(
        Request $request,
        UserDirectoryInterface $userDirectory,
        MasterDirectoryInterface $masterDirectory
    ): Response {
        $search = $request->string('search')->trim()->toString();

        return Inertia::render('modules/core/users/index', [
            'users' => $userDirectory->listUsers($search !== '' ? $search : null),
            'roles' => Role::query()->where('guard_name', 'web')->orderBy('name')->pluck('name')->values()->all(),
            'companies' => $masterDirectory->companyOptions(),
            'branches' => $masterDirectory->branchOptions(),
            'canManage' => (bool) $request->user()?->can('core.users.manage'),
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['nullable', 'string', 'max:50', 'unique:users,code'],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:100'],
            'phone' => ['nullable', 'string', 'max:30'],
            'division' => ['nullable', 'string', 'max:100'],
            'position' => ['nullable', 'string', 'max:100'],
            'default_company_id' => ['nullable', 'integer'],
            'default_branch_id' => ['nullable', 'integer'],
            'is_active' => ['boolean'],
            'roles' => ['array'],
            'roles.*' => ['string', Rule::exists('roles', 'name')->where('guard_name', 'web')],
        ]);

        $code = isset($validated['code']) && trim($validated['code']) !== ''
            ? strtoupper(trim($validated['code']))
            : null;

        $user = User::query()->create([
            'code' => $code,
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'password' => Hash::make($validated['password']),
            'phone' => $validated['phone'] ? trim($validated['phone']) : null,
            'division' => $validated['division'] ? trim($validated['division']) : null,
            'position' => $validated['position'] ? trim($validated['position']) : null,
            'default_company_id' => $validated['default_company_id'] ?: null,
            'default_branch_id' => $validated['default_branch_id'] ?: null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'email_verified_at' => now(),
        ]);

        $user->syncRoles($validated['roles'] ?? []);

        return redirect()
            ->route('core.users.index')
            ->with('success', "Pengguna {$user->name} berhasil ditambahkan.");
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['nullable', 'string', 'max:50', Rule::unique('users', 'code')->ignore($user->id)],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => ['nullable', 'string', 'min:8', 'max:100'],
            'phone' => ['nullable', 'string', 'max:30'],
            'division' => ['nullable', 'string', 'max:100'],
            'position' => ['nullable', 'string', 'max:100'],
            'default_company_id' => ['nullable', 'integer'],
            'default_branch_id' => ['nullable', 'integer'],
            'is_active' => ['boolean'],
            'roles' => ['array'],
            'roles.*' => ['string', Rule::exists('roles', 'name')->where('guard_name', 'web')],
        ]);

        $isActive = (bool) ($validated['is_active'] ?? true);
        $newRoles = $validated['roles'] ?? [];

        if ($request->user()?->id === $user->id && ! $isActive) {
            return back()->with('error', 'Anda tidak dapat menonaktifkan akun yang sedang digunakan.');
        }

        if ($user->hasRole('super-admin') && ! in_array('super-admin', $newRoles, true)) {
            $superAdminCount = User::role('super-admin')->count();
            if ($superAdminCount <= 1) {
                return back()->with('error', 'Role super-admin terakhir tidak dapat dicabut.');
            }
        }

        $code = isset($validated['code']) && trim($validated['code']) !== ''
            ? strtoupper(trim($validated['code']))
            : null;

        $payload = [
            'code' => $code,
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'phone' => $validated['phone'] ? trim($validated['phone']) : null,
            'division' => $validated['division'] ? trim($validated['division']) : null,
            'position' => $validated['position'] ? trim($validated['position']) : null,
            'default_company_id' => $validated['default_company_id'] ?: null,
            'default_branch_id' => $validated['default_branch_id'] ?: null,
            'is_active' => $isActive,
        ];

        if (! empty($validated['password'])) {
            $payload['password'] = Hash::make($validated['password']);
        }

        $user->update($payload);
        $user->syncRoles($newRoles);

        return redirect()
            ->route('core.users.index')
            ->with('success', "Data pengguna {$user->name} berhasil diperbarui.");
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        if ($request->user()?->id === $user->id) {
            return back()->with('error', 'Anda tidak dapat menghapus akun sendiri.');
        }

        if ($user->hasRole('super-admin') && User::role('super-admin')->count() <= 1) {
            return back()->with('error', 'Pengguna super-admin terakhir tidak dapat dihapus.');
        }

        $name = $user->name;
        $user->delete();

        return redirect()
            ->route('core.users.index')
            ->with('success', "Pengguna {$name} berhasil dihapus.");
    }
}
