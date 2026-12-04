<?php

namespace Modules\Core\Contracts;

use Illuminate\Support\Collection;

interface UserDirectoryInterface
{
    public function countUsers(): int;

    /**
     * @return Collection<int, array{
     *     id: int,
     *     code: ?string,
     *     name: string,
     *     email: string,
     *     phone: ?string,
     *     division: ?string,
     *     position: ?string,
     *     default_company_id: ?int,
     *     default_branch_id: ?int,
     *     company_name: ?string,
     *     branch_name: ?string,
     *     is_active: bool,
     *     roles: list<string>,
     *     two_factor_enabled: bool,
     *     created_at: string
     * }>
     */
    public function listUsers(?string $search = null): Collection;
}
