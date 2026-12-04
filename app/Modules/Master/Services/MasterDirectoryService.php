<?php

namespace Modules\Master\Services;

use Modules\Master\Contracts\MasterDirectoryInterface;
use Modules\Master\Models\BankAccount;
use Modules\Master\Models\Branch;
use Modules\Master\Models\Company;
use Modules\Master\Models\Department;

class MasterDirectoryService implements MasterDirectoryInterface
{
    public function companyOptions(): array
    {
        return Company::query()
            ->where('is_active', true)
            ->orderBy('code')
            ->get(['id', 'code', 'name', 'legal_name'])
            ->map(fn (Company $company) => [
                'id' => $company->id,
                'code' => $company->code,
                'name' => $company->name,
                'legal_name' => $company->legal_name,
            ])
            ->values()
            ->all();
    }

    public function branchOptions(): array
    {
        return Branch::query()
            ->where('is_active', true)
            ->orderBy('code')
            ->get(['id', 'company_id', 'code', 'name'])
            ->map(fn (Branch $branch) => [
                'id' => $branch->id,
                'company_id' => $branch->company_id,
                'code' => $branch->code,
                'name' => $branch->name,
            ])
            ->values()
            ->all();
    }

    public function companyNamesById(): array
    {
        return Company::query()
            ->pluck('name', 'id')
            ->mapWithKeys(fn ($name, $id) => [(int) $id => (string) $name])
            ->all();
    }

    public function branchNamesById(): array
    {
        return Branch::query()
            ->pluck('name', 'id')
            ->mapWithKeys(fn ($name, $id) => [(int) $id => (string) $name])
            ->all();
    }

    public function summaryCounts(): array
    {
        return [
            'companies' => Company::query()->count(),
            'branches' => Branch::query()->count(),
            'departments' => Department::query()->count(),
            'bank_accounts' => BankAccount::query()->count(),
        ];
    }
}
