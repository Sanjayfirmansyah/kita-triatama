<?php

namespace Modules\Core\Services;

use App\Models\User;
use Illuminate\Support\Collection;
use Modules\Core\Contracts\UserDirectoryInterface;
use Modules\Master\Contracts\MasterDirectoryInterface;

class UserDirectoryService implements UserDirectoryInterface
{
    public function __construct(
        private readonly MasterDirectoryInterface $masterDirectory
    ) {}

    public function countUsers(): int
    {
        return User::query()->count();
    }

    public function listUsers(?string $search = null): Collection
    {
        $companyNames = $this->masterDirectory->companyNamesById();
        $branchNames = $this->masterDirectory->branchNamesById();

        return User::query()
            ->with('roles')
            ->when($search, function ($query, string $term) {
                $query->where(function ($sub) use ($term) {
                    $sub->where('name', 'like', "%{$term}%")
                        ->orWhere('email', 'like', "%{$term}%")
                        ->orWhere('code', 'like', "%{$term}%");
                });
            })
            ->orderBy('id')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'code' => $user->code,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'division' => $user->division,
                'position' => $user->position,
                'default_company_id' => $user->default_company_id ? (int) $user->default_company_id : null,
                'default_branch_id' => $user->default_branch_id ? (int) $user->default_branch_id : null,
                'company_name' => $user->default_company_id ? ($companyNames[(int) $user->default_company_id] ?? null) : null,
                'branch_name' => $user->default_branch_id ? ($branchNames[(int) $user->default_branch_id] ?? null) : null,
                'is_active' => (bool) ($user->is_active ?? true),
                'roles' => $user->getRoleNames()->values()->all(),
                'two_factor_enabled' => ! is_null($user->two_factor_confirmed_at),
                'created_at' => $user->created_at?->toDateTimeString() ?? '-',
            ]);
    }
}
