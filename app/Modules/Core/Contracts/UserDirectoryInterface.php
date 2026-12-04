<?php

namespace Modules\Core\Contracts;

use Illuminate\Support\Collection;

interface UserDirectoryInterface
{
    public function countUsers(): int;

    /**
     * @return Collection<int, array{id: int, name: string, email: string, roles: list<string>, two_factor_enabled: bool, created_at: string}>
     */
    public function listUsers(?string $search = null): Collection;
}
