<?php

namespace Modules\Core\Services;

use App\Models\User;
use Illuminate\Support\Collection;
use Modules\Core\Contracts\UserDirectoryInterface;

class UserDirectoryService implements UserDirectoryInterface
{
    public function countUsers(): int
    {
        return User::query()->count();
    }

    public function listUsers(?string $search = null): Collection
    {
        return User::query()
            ->with('roles')
            ->when($search, function ($query, string $term) {
                $query->where(function ($sub) use ($term) {
                    $sub->where('name', 'like', "%{$term}%")
                        ->orWhere('email', 'like', "%{$term}%");
                });
            })
            ->orderBy('id')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'roles' => $user->getRoleNames()->values()->all(),
                'two_factor_enabled' => ! is_null($user->two_factor_confirmed_at),
                'created_at' => $user->created_at?->toDateTimeString() ?? '-',
            ]);
    }
}
