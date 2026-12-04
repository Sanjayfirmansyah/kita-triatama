<?php

namespace Modules\Master\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Master\Models\Branch;
use Modules\Master\Models\Company;

class BranchesController extends Controller
{
    public function index(Request $request): Response
    {
        $branches = Branch::query()
            ->with('company:id,code,name')
            ->withCount('bankAccounts')
            ->orderBy('company_id')
            ->orderBy('code')
            ->get()
            ->map(fn (Branch $branch) => [
                'id' => $branch->id,
                'company_id' => $branch->company_id,
                'company_code' => $branch->company?->code ?? '-',
                'company_name' => $branch->company?->name ?? '-',
                'legacy_id' => $branch->legacy_id,
                'code' => $branch->code,
                'name' => $branch->name,
                'tax_mode' => $branch->tax_mode,
                'phone' => $branch->phone,
                'email' => $branch->email,
                'address' => $branch->address,
                'is_active' => $branch->is_active,
                'bank_accounts_count' => (int) $branch->bank_accounts_count,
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

        return Inertia::render('modules/master/branches/index', [
            'branches' => $branches,
            'companies' => $companies,
            'canManage' => (bool) $request->user()?->can('master.branches.manage'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'company_id' => ['required', 'integer', 'exists:master_companies,id'],
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9\-_]+$/', 'unique:master_branches,code'],
            'name' => ['required', 'string', 'max:120'],
            'tax_mode' => ['required', 'string', Rule::in(['tax', 'non_tax'])],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:120'],
            'address' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['boolean'],
        ]);

        $branch = Branch::query()->create([
            'company_id' => (int) $validated['company_id'],
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'tax_mode' => $validated['tax_mode'],
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'email' => isset($validated['email']) && trim($validated['email']) !== '' ? strtolower(trim($validated['email'])) : null,
            'address' => isset($validated['address']) && trim($validated['address']) !== '' ? trim($validated['address']) : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.branches.index')
            ->with('success', "Cabang {$branch->name} ({$branch->code}) berhasil ditambahkan.");
    }

    public function update(Request $request, Branch $branch): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'company_id' => ['required', 'integer', 'exists:master_companies,id'],
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9\-_]+$/', Rule::unique('master_branches', 'code')->ignore($branch->id)],
            'name' => ['required', 'string', 'max:120'],
            'tax_mode' => ['required', 'string', Rule::in(['tax', 'non_tax'])],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:120'],
            'address' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['boolean'],
        ]);

        $branch->update([
            'company_id' => (int) $validated['company_id'],
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'tax_mode' => $validated['tax_mode'],
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'email' => isset($validated['email']) && trim($validated['email']) !== '' ? strtolower(trim($validated['email'])) : null,
            'address' => isset($validated['address']) && trim($validated['address']) !== '' ? trim($validated['address']) : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.branches.index')
            ->with('success', "Cabang {$branch->name} berhasil diperbarui.");
    }

    public function destroy(Branch $branch): RedirectResponse
    {
        if ($branch->bankAccounts()->exists()) {
            return back()->with('error', "Cabang {$branch->name} tidak dapat dihapus karena masih terkait dengan rekening bank atau kas.");
        }

        $name = $branch->name;
        $branch->delete();

        return redirect()
            ->route('master.branches.index')
            ->with('success', "Cabang {$name} berhasil dihapus.");
    }
}
