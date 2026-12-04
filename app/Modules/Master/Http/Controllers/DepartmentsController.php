<?php

namespace Modules\Master\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Master\Models\Company;
use Modules\Master\Models\Department;

class DepartmentsController extends Controller
{
    public function index(Request $request): Response
    {
        $departments = Department::query()
            ->with('company:id,code,name')
            ->orderBy('code')
            ->get()
            ->map(fn (Department $department) => [
                'id' => $department->id,
                'company_id' => $department->company_id,
                'company_name' => $department->company?->name,
                'code' => $department->code,
                'name' => $department->name,
                'description' => $department->description,
                'is_active' => $department->is_active,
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

        return Inertia::render('modules/master/departments/index', [
            'departments' => $departments,
            'companies' => $companies,
            'canManage' => (bool) $request->user()?->can('master.departments.manage'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'company_id' => ['nullable', 'integer', 'exists:master_companies,id'],
            'code' => ['required', 'string', 'max:30', 'regex:/^[A-Z0-9\-_]+$/', 'unique:master_departments,code'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $department = Department::query()->create([
            'company_id' => ! empty($validated['company_id']) ? (int) $validated['company_id'] : null,
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'description' => isset($validated['description']) && trim($validated['description']) !== '' ? trim($validated['description']) : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.departments.index')
            ->with('success', "Divisi {$department->name} ({$department->code}) berhasil ditambahkan.");
    }

    public function update(Request $request, Department $department): RedirectResponse
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'company_id' => ['nullable', 'integer', 'exists:master_companies,id'],
            'code' => ['required', 'string', 'max:30', 'regex:/^[A-Z0-9\-_]+$/', Rule::unique('master_departments', 'code')->ignore($department->id)],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $department->update([
            'company_id' => ! empty($validated['company_id']) ? (int) $validated['company_id'] : null,
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'description' => isset($validated['description']) && trim($validated['description']) !== '' ? trim($validated['description']) : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()
            ->route('master.departments.index')
            ->with('success', "Divisi {$department->name} berhasil diperbarui.");
    }

    public function destroy(Department $department): RedirectResponse
    {
        $name = $department->name;
        $department->delete();

        return redirect()
            ->route('master.departments.index')
            ->with('success', "Divisi {$name} berhasil dihapus.");
    }
}
