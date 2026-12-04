<?php

namespace Modules\Master\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Master\Models\BankAccount;
use Modules\Master\Models\Branch;
use Modules\Master\Models\Company;

class BankAccountsController extends Controller
{
    public function index(Request $request): Response
    {
        $bankAccounts = BankAccount::query()
            ->with(['company:id,code,name', 'branch:id,company_id,code,name'])
            ->orderBy('company_id')
            ->orderBy('code')
            ->get()
            ->map(fn (BankAccount $account) => [
                'id' => $account->id,
                'company_id' => $account->company_id,
                'company_code' => $account->company?->code ?? '-',
                'company_name' => $account->company?->name ?? '-',
                'branch_id' => $account->branch_id,
                'branch_name' => $account->branch?->name,
                'code' => $account->code,
                'account_type' => $account->account_type,
                'bank_name' => $account->bank_name,
                'account_number' => $account->account_number,
                'account_holder' => $account->account_holder,
                'currency' => $account->currency,
                'is_active' => $account->is_active,
            ])
            ->values()
            ->all();

        $companies = Company::query()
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

        $branches = Branch::query()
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

        return Inertia::render('modules/master/bank-accounts/index', [
            'bankAccounts' => $bankAccounts,
            'companies' => $companies,
            'branches' => $branches,
            'canManage' => (bool) $request->user()?->can('master.bank_accounts.manage'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
            'currency' => strtoupper(trim((string) $request->input('currency', 'IDR'))),
        ]);

        $companyId = (int) $request->input('company_id');

        $validated = $request->validate([
            'company_id' => ['required', 'integer', 'exists:master_companies,id'],
            'branch_id' => [
                'nullable',
                'integer',
                Rule::exists('master_branches', 'id')->where('company_id', $companyId),
            ],
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9\-_]+$/', 'unique:master_bank_accounts,code'],
            'account_type' => ['required', 'string', Rule::in(['bank', 'cash', 'petty_cash'])],
            'bank_name' => ['required', 'string', 'max:100'],
            'account_number' => ['nullable', 'string', 'max:60'],
            'account_holder' => ['required', 'string', 'max:150'],
            'currency' => ['required', 'string', 'max:10'],
            'is_active' => ['boolean'],
        ]);

        $account = BankAccount::query()->create([
            'company_id' => (int) $validated['company_id'],
            'branch_id' => ! empty($validated['branch_id']) ? (int) $validated['branch_id'] : null,
            'code' => $validated['code'],
            'account_type' => $validated['account_type'],
            'bank_name' => trim($validated['bank_name']),
            'account_number' => isset($validated['account_number']) && trim($validated['account_number']) !== '' ? trim($validated['account_number']) : null,
            'account_holder' => trim($validated['account_holder']),
            'currency' => $validated['currency'] ?: 'IDR',
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.bank-accounts.index')
            ->with('success', "Rekening {$account->bank_name} ({$account->code}) berhasil ditambahkan.");
    }

    public function update(Request $request, BankAccount $bankAccount): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
            'currency' => strtoupper(trim((string) $request->input('currency', 'IDR'))),
        ]);

        $companyId = (int) $request->input('company_id');

        $validated = $request->validate([
            'company_id' => ['required', 'integer', 'exists:master_companies,id'],
            'branch_id' => [
                'nullable',
                'integer',
                Rule::exists('master_branches', 'id')->where('company_id', $companyId),
            ],
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9\-_]+$/', Rule::unique('master_bank_accounts', 'code')->ignore($bankAccount->id)],
            'account_type' => ['required', 'string', Rule::in(['bank', 'cash', 'petty_cash'])],
            'bank_name' => ['required', 'string', 'max:100'],
            'account_number' => ['nullable', 'string', 'max:60'],
            'account_holder' => ['required', 'string', 'max:150'],
            'currency' => ['required', 'string', 'max:10'],
            'is_active' => ['boolean'],
        ]);

        $bankAccount->update([
            'company_id' => (int) $validated['company_id'],
            'branch_id' => ! empty($validated['branch_id']) ? (int) $validated['branch_id'] : null,
            'code' => $validated['code'],
            'account_type' => $validated['account_type'],
            'bank_name' => trim($validated['bank_name']),
            'account_number' => isset($validated['account_number']) && trim($validated['account_number']) !== '' ? trim($validated['account_number']) : null,
            'account_holder' => trim($validated['account_holder']),
            'currency' => $validated['currency'] ?: 'IDR',
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.bank-accounts.index')
            ->with('success', "Rekening {$bankAccount->bank_name} berhasil diperbarui.");
    }

    public function destroy(BankAccount $bankAccount): RedirectResponse
    {
        $label = "{$bankAccount->bank_name} ({$bankAccount->code})";
        $bankAccount->delete();

        return redirect()
            ->route('master.bank-accounts.index')
            ->with('success', "Rekening {$label} berhasil dihapus.");
    }
}
