<?php

namespace Modules\Master\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Master\Models\Company;

class CompaniesController extends Controller
{
    public function index(Request $request): Response
    {
        $companies = Company::query()
            ->withCount(['branches', 'departments', 'bankAccounts'])
            ->orderBy('code')
            ->get()
            ->map(fn (Company $company) => [
                'id' => $company->id,
                'code' => $company->code,
                'name' => $company->name,
                'legal_name' => $company->legal_name,
                'npwp' => $company->npwp,
                'legacy_prefix' => $company->legacy_prefix,
                'phone' => $company->phone,
                'email' => $company->email,
                'address' => $company->address,
                'director_name' => $company->director_name,
                'is_active' => $company->is_active,
                'branches_count' => (int) $company->branches_count,
                'departments_count' => (int) $company->departments_count,
                'bank_accounts_count' => (int) $company->bank_accounts_count,
            ])
            ->values()
            ->all();

        return Inertia::render('modules/master/companies/index', [
            'companies' => $companies,
            'canManage' => (bool) $request->user()?->can('master.companies.manage'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:30', 'regex:/^[A-Z0-9\-_]+$/', 'unique:master_companies,code'],
            'name' => ['required', 'string', 'max:120'],
            'legal_name' => ['required', 'string', 'max:180'],
            'npwp' => ['nullable', 'string', 'max:40'],
            'legacy_prefix' => ['nullable', 'string', 'max:30'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:120'],
            'address' => ['nullable', 'string', 'max:1000'],
            'director_name' => ['nullable', 'string', 'max:120'],
            'is_active' => ['boolean'],
        ]);

        $company = Company::query()->create([
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'legal_name' => trim($validated['legal_name']),
            'npwp' => isset($validated['npwp']) && trim($validated['npwp']) !== '' ? trim($validated['npwp']) : null,
            'legacy_prefix' => isset($validated['legacy_prefix']) && trim($validated['legacy_prefix']) !== '' ? strtolower(trim($validated['legacy_prefix'])) : null,
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'email' => isset($validated['email']) && trim($validated['email']) !== '' ? strtolower(trim($validated['email'])) : null,
            'address' => isset($validated['address']) && trim($validated['address']) !== '' ? trim($validated['address']) : null,
            'director_name' => isset($validated['director_name']) && trim($validated['director_name']) !== '' ? trim($validated['director_name']) : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.companies.index')
            ->with('success', "Perusahaan {$company->name} ({$company->code}) berhasil ditambahkan.");
    }

    public function update(Request $request, Company $company): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:30', 'regex:/^[A-Z0-9\-_]+$/', Rule::unique('master_companies', 'code')->ignore($company->id)],
            'name' => ['required', 'string', 'max:120'],
            'legal_name' => ['required', 'string', 'max:180'],
            'npwp' => ['nullable', 'string', 'max:40'],
            'legacy_prefix' => ['nullable', 'string', 'max:30'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:120'],
            'address' => ['nullable', 'string', 'max:1000'],
            'director_name' => ['nullable', 'string', 'max:120'],
            'is_active' => ['boolean'],
        ]);

        $company->update([
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'legal_name' => trim($validated['legal_name']),
            'npwp' => isset($validated['npwp']) && trim($validated['npwp']) !== '' ? trim($validated['npwp']) : null,
            'legacy_prefix' => isset($validated['legacy_prefix']) && trim($validated['legacy_prefix']) !== '' ? strtolower(trim($validated['legacy_prefix'])) : null,
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'email' => isset($validated['email']) && trim($validated['email']) !== '' ? strtolower(trim($validated['email'])) : null,
            'address' => isset($validated['address']) && trim($validated['address']) !== '' ? trim($validated['address']) : null,
            'director_name' => isset($validated['director_name']) && trim($validated['director_name']) !== '' ? trim($validated['director_name']) : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.companies.index')
            ->with('success', "Perusahaan {$company->name} berhasil diperbarui.");
    }

    public function destroy(Company $company): RedirectResponse
    {
        if ($company->branches()->exists()) {
            return back()->with('error', "Perusahaan {$company->name} tidak dapat dihapus karena masih memiliki cabang terdaftar.");
        }

        if ($company->bankAccounts()->exists()) {
            return back()->with('error', "Perusahaan {$company->name} tidak dapat dihapus karena masih memiliki rekening bank atau kas.");
        }

        $name = $company->name;
        $company->delete();

        return redirect()
            ->route('master.companies.index')
            ->with('success', "Perusahaan {$name} berhasil dihapus.");
    }
}
