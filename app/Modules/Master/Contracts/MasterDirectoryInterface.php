<?php

namespace Modules\Master\Contracts;

interface MasterDirectoryInterface
{
    /**
     * @return list<array{id: int, code: string, name: string, legal_name: string}>
     */
    public function companyOptions(): array;

    /**
     * @return list<array{id: int, company_id: int, code: string, name: string}>
     */
    public function branchOptions(): array;

    /**
     * @return array<int, string>
     */
    public function companyNamesById(): array;

    /**
     * @return array<int, string>
     */
    public function branchNamesById(): array;

    /**
     * @return array{companies: int, branches: int, departments: int, bank_accounts: int}
     */
    public function summaryCounts(): array;
}
