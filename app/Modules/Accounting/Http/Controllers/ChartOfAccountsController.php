<?php

namespace Modules\Accounting\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Accounting\Services\CoaExcelService;
use Modules\Accounting\Services\CoaService;
use Modules\Accounting\Support\CoaCatalog;
use Modules\Master\Models\Company;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChartOfAccountsController extends Controller
{
    public function __construct(
        private readonly CoaService $coaService,
        private readonly CoaExcelService $excelService,
    ) {}

    public function index(Request $request): Response
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        $activeCompanyId = $resolved['activeCompanyId'];

        $filterId = trim((string) $request->query('id', ''));
        $filterCode = trim((string) $request->query('code', ''));
        $filterName = trim((string) $request->query('name', ''));
        $filterLevel = trim((string) $request->query('level', ''));
        $filterGroup = trim((string) $request->query('groups', ''));
        $onlyPostable = $request->boolean('only_postable', false);
        $perPage = (int) $request->query('per_page', 15);
        if (! in_array($perPage, [15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        $duplicateCodes = $activeCompanyId ? $this->coaService->getDuplicateCodes($activeCompanyId) : [];
        $duplicateLookup = array_flip($duplicateCodes);

        $summary = $activeCompanyId
            ? $this->coaService->getBeginningBalanceSummary($activeCompanyId)
            : [
                'total_accounts' => 0,
                'total_level5' => 0,
                'filled_count' => 0,
                'total_debit' => '0.00',
                'total_credit' => '0.00',
                'difference' => '0.00',
                'is_balanced' => true,
                'duplicate_code_count' => 0,
            ];

        if ($activeCompanyId) {
            $query = ChartOfAccount::query()
                ->with('parent:id,code,name,level')
                ->where('company_id', $activeCompanyId);

            if ($filterId !== '' && is_numeric($filterId)) {
                $idNum = (int) $filterId;
                $query->where(function ($q) use ($idNum): void {
                    $q->where('id', $idNum)->orWhere('legacy_id', $idNum);
                });
            }

            if ($filterCode !== '') {
                $query->where('code', 'like', '%'.$filterCode.'%');
            }

            if ($filterName !== '') {
                $query->where('name', 'like', '%'.$filterName.'%');
            }

            if ($filterLevel !== '' && in_array((int) $filterLevel, [1, 2, 3, 4, 5], true)) {
                $query->where('level', (int) $filterLevel);
            }

            if (in_array($filterGroup, ['neraca', 'laba-rugi'], true)) {
                $query->where('groups', $filterGroup);
            }

            if ($onlyPostable) {
                $query->where('is_postable', true);
            }

            $paginator = $query
                ->orderBy('lft')
                ->orderBy('code')
                ->orderBy('id')
                ->paginate($perPage)
                ->withQueryString();

            $rows = collect($paginator->items())
                ->map(fn (ChartOfAccount $coa) => [
                    'id' => (int) $coa->id,
                    'legacy_id' => $coa->legacy_id,
                    'company_id' => (int) $coa->company_id,
                    'parent_id' => $coa->parent_id,
                    'parent_label' => $coa->parent ? "({$coa->parent->code}) {$coa->parent->name}" : null,
                    'level' => (int) $coa->level,
                    'code' => $coa->code,
                    'code_segment' => $coa->extractCodeSegment(),
                    'name' => $coa->name,
                    'journal_type' => $coa->journal_type,
                    'journal_type_label' => CoaCatalog::journalTypeLabel($coa->journal_type),
                    'normal_balance' => $coa->normal_balance,
                    'groups' => $coa->groups,
                    'is_contra' => (bool) $coa->is_contra,
                    'is_postable' => (bool) $coa->is_postable,
                    'beginning_balance_debit' => (string) $coa->beginning_balance_debit,
                    'beginning_balance_credit' => (string) $coa->beginning_balance_credit,
                    'beginning_balance_date' => $coa->beginning_balance_date?->format('Y-m-d'),
                    'description' => $coa->description,
                    'is_active' => (bool) $coa->is_active,
                    'is_duplicate_code' => isset($duplicateLookup[$coa->code]),
                ])
                ->values()
                ->all();

            $pagination = [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ];
        } else {
            $rows = [];
            $pagination = [
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => $perPage,
                'total' => 0,
                'from' => null,
                'to' => null,
            ];
        }

        $user = $request->user();
        $canManage = ($user?->hasRole('super-admin') ?? false) || (bool) $user?->can('accounting.coa.manage');

        return Inertia::render('modules/accounting/coa/index', [
            'accounts' => $rows,
            'pagination' => $pagination,
            'filters' => [
                'id' => $filterId,
                'code' => $filterCode,
                'name' => $filterName,
                'level' => $filterLevel,
                'groups' => $filterGroup,
                'only_postable' => $onlyPostable,
                'per_page' => $perPage,
            ],
            'companies' => $resolved['companies'],
            'activeCompanyId' => $activeCompanyId,
            'summary' => $summary,
            'duplicateCodes' => $duplicateCodes,
            'catalog' => [
                'journal_types' => CoaCatalog::allJournalTypes(),
                'normal_balances' => CoaCatalog::normalBalanceOptions(),
                'post_groups' => CoaCatalog::postGroupOptions(),
            ],
            'canManage' => $canManage,
        ]);
    }

    public function parents(Request $request): JsonResponse
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        $companyId = (int) ($request->query('company_id') ?: $resolved['activeCompanyId']);
        $q = trim((string) $request->query('q', ''));
        $excludeId = $request->query('exclude_id') ? (int) $request->query('exclude_id') : null;

        $query = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->whereIn('level', [1, 2, 3, 4]);

        if ($excludeId) {
            $query->where('id', '!=', $excludeId);
        }

        if ($q !== '') {
            $query->where(function ($sub) use ($q): void {
                $sub->where('code', 'like', '%'.$q.'%')
                    ->orWhere('name', 'like', '%'.$q.'%');
            });
        }

        $items = $query
            ->orderBy('lft')
            ->orderBy('code')
            ->limit(60)
            ->get(['id', 'code', 'name', 'level', 'journal_type', 'normal_balance', 'groups'])
            ->map(fn (ChartOfAccount $coa) => [
                'id' => (int) $coa->id,
                'code' => $coa->code,
                'name' => $coa->name,
                'level' => (int) $coa->level,
                'label' => "({$coa->code}) {$coa->name}",
                'journal_type' => $coa->journal_type,
                'normal_balance' => $coa->normal_balance,
                'groups' => $coa->groups,
            ])
            ->values()
            ->all();

        return response()->json(['items' => $items]);
    }

    public function nextCode(Request $request): JsonResponse
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        $companyId = (int) ($request->query('company_id') ?: $resolved['activeCompanyId']);
        $parentId = $request->query('parent_id');

        $parent = null;
        if ($parentId !== null && $parentId !== '' && (int) $parentId > 0) {
            $parent = ChartOfAccount::query()
                ->where('company_id', $companyId)
                ->find((int) $parentId);

            if (! $parent) {
                return response()->json(['message' => 'Kelompok induk tidak ditemukan.'], 404);
            }

            if ($parent->level >= 5) {
                return response()->json(['message' => 'Level perkiraan tidak boleh melebihi Level 5.'], 422);
            }
        }

        return response()->json($this->coaService->generateNextCode($companyId, $parent));
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'company_id' => ['required', 'integer', 'exists:master_companies,id'],
            'parent_id' => ['nullable', 'integer'],
            'use_manual_code' => ['boolean'],
            'code' => ['nullable', 'string', 'max:60'],
            'name' => ['required', 'string', 'max:255'],
            'journal_type' => ['required', 'string', Rule::in(CoaCatalog::journalTypeValues())],
            'normal_balance' => ['required', 'string', Rule::in(['D', 'C'])],
            'groups' => ['required', 'string', Rule::in(['neraca', 'laba-rugi'])],
            'beginning_balance_debit' => ['nullable'],
            'beginning_balance_credit' => ['nullable'],
            'beginning_balance_date' => ['nullable', 'date'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $companyId = (int) $validated['company_id'];
        $parent = null;

        if (! empty($validated['parent_id'])) {
            $parent = ChartOfAccount::query()
                ->where('company_id', $companyId)
                ->find((int) $validated['parent_id']);

            if (! $parent) {
                throw ValidationException::withMessages([
                    'parent_id' => 'Kelompok induk tidak ditemukan pada perusahaan ini.',
                ]);
            }

            if ($parent->level >= 5) {
                throw ValidationException::withMessages([
                    'parent_id' => 'Maaf, level perkiraan tidak boleh melebihi Level 5.',
                ]);
            }
        }

        $level = $parent ? ($parent->level + 1) : 1;
        $useManual = (bool) ($validated['use_manual_code'] ?? false);

        if ($useManual) {
            $manualInput = trim((string) ($validated['code'] ?? ''));
            if ($manualInput === '') {
                throw ValidationException::withMessages([
                    'code' => 'Kode manual wajib diisi jika opsi Kode Manual dicentang.',
                ]);
            }
            $fullCode = $this->coaService->composeCode($level, $parent, $manualInput);
        } else {
            $generated = $this->coaService->generateNextCode($companyId, $parent);
            $fullCode = $generated['full_code'];
        }

        $codeExists = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->where('code', $fullCode)
            ->exists();

        if ($codeExists) {
            throw ValidationException::withMessages([
                'code' => "Kode perkiraan {$fullCode} sudah digunakan pada perusahaan ini.",
            ]);
        }

        $bbDebit = $level === 5 ? $this->coaService->normalizeDecimal($validated['beginning_balance_debit'] ?? 0) : '0.00';
        $bbCredit = $level === 5 ? $this->coaService->normalizeDecimal($validated['beginning_balance_credit'] ?? 0) : '0.00';

        if (bccomp($bbDebit, '0.00', 2) < 0 || bccomp($bbCredit, '0.00', 2) < 0) {
            throw ValidationException::withMessages([
                'beginning_balance_debit' => 'Saldo awal tidak boleh bernilai negatif.',
            ]);
        }

        if (bccomp($bbDebit, '0.00', 2) > 0 && bccomp($bbCredit, '0.00', 2) > 0) {
            throw ValidationException::withMessages([
                'beginning_balance_debit' => 'Saldo awal tidak boleh mengisi Debit dan Kredit sekaligus.',
            ]);
        }

        $meta = $this->coaService->deriveHierarchyMetadata($parent, $level, $fullCode);
        $maxSort = (int) ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->when(
                $parent,
                fn ($q) => $q->where('parent_id', $parent->id),
                fn ($q) => $q->whereNull('parent_id')
            )
            ->max('sort_order');

        $coa = DB::transaction(function () use (
            $companyId,
            $parent,
            $level,
            $fullCode,
            $validated,
            $meta,
            $bbDebit,
            $bbCredit,
            $maxSort,
            $request
        ): ChartOfAccount {
            return ChartOfAccount::query()->create([
                'company_id' => $companyId,
                'parent_id' => $parent?->id,
                'sort_order' => $maxSort + 10,
                'level' => $level,
                'code' => $fullCode,
                'parent_account' => $meta['parent_account'],
                'header_account' => $meta['header_account'],
                'sub_header_account' => $meta['sub_header_account'],
                'name' => trim($validated['name']),
                'journal_type' => $validated['journal_type'],
                'normal_balance' => $validated['normal_balance'],
                'groups' => $validated['groups'],
                'is_contra' => CoaCatalog::detectContraAccount($validated['journal_type'], $validated['normal_balance']),
                'is_postable' => $meta['is_postable'],
                'beginning_balance_debit' => $bbDebit,
                'beginning_balance_credit' => $bbCredit,
                'beginning_balance_date' => $level === 5 ? (! empty($validated['beginning_balance_date']) ? $validated['beginning_balance_date'] : now()->toDateString()) : null,
                'description' => isset($validated['description']) && trim($validated['description']) !== '' ? trim($validated['description']) : null,
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'created_by' => $request->user()?->id,
                'updated_by' => $request->user()?->id,
            ]);
        });

        $this->coaService->rebuildNestedSet($companyId);

        return back()->with('success', "Perkiraan ({$coa->code}) {$coa->name} berhasil ditambahkan.");
    }

    public function update(Request $request, ChartOfAccount $chartOfAccount): RedirectResponse
    {
        $validated = $request->validate([
            'parent_id' => ['nullable', 'integer'],
            'use_manual_code' => ['boolean'],
            'code' => ['nullable', 'string', 'max:60'],
            'name' => ['required', 'string', 'max:255'],
            'journal_type' => ['required', 'string', Rule::in(CoaCatalog::journalTypeValues())],
            'normal_balance' => ['required', 'string', Rule::in(['D', 'C'])],
            'groups' => ['required', 'string', Rule::in(['neraca', 'laba-rugi'])],
            'beginning_balance_debit' => ['nullable'],
            'beginning_balance_credit' => ['nullable'],
            'beginning_balance_date' => ['nullable', 'date'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $companyId = (int) $chartOfAccount->company_id;
        $parent = null;

        if (! empty($validated['parent_id'])) {
            $targetParentId = (int) $validated['parent_id'];
            if ($this->coaService->isDescendantOrSelf($chartOfAccount, $targetParentId)) {
                throw ValidationException::withMessages([
                    'parent_id' => 'Kelompok induk tidak boleh dirinya sendiri atau sub-akun turunannya.',
                ]);
            }

            $parent = ChartOfAccount::query()
                ->where('company_id', $companyId)
                ->find($targetParentId);

            if (! $parent) {
                throw ValidationException::withMessages([
                    'parent_id' => 'Kelompok induk tidak ditemukan pada perusahaan ini.',
                ]);
            }

            if ($parent->level >= 5) {
                throw ValidationException::withMessages([
                    'parent_id' => 'Maaf, level perkiraan tidak boleh melebihi Level 5.',
                ]);
            }
        }

        $level = $parent ? ($parent->level + 1) : 1;
        $parentChanged = ($parent?->id) !== $chartOfAccount->parent_id;

        $useManual = (bool) ($validated['use_manual_code'] ?? false);
        $rawCodeInput = trim((string) ($validated['code'] ?? ''));

        if ($useManual && $rawCodeInput !== '') {
            $fullCode = $this->coaService->composeCode($level, $parent, $rawCodeInput);
        } elseif ($parentChanged) {
            $generated = $this->coaService->generateNextCode($companyId, $parent);
            $fullCode = $generated['full_code'];
        } else {
            $fullCode = $chartOfAccount->code;
        }

        $codeExists = ChartOfAccount::query()
            ->where('company_id', $companyId)
            ->where('code', $fullCode)
            ->where('id', '!=', $chartOfAccount->id)
            ->exists();

        if ($codeExists) {
            throw ValidationException::withMessages([
                'code' => "Kode perkiraan {$fullCode} sudah digunakan oleh akun lain pada perusahaan ini.",
            ]);
        }

        $bbDebit = $level === 5 ? $this->coaService->normalizeDecimal($validated['beginning_balance_debit'] ?? 0) : '0.00';
        $bbCredit = $level === 5 ? $this->coaService->normalizeDecimal($validated['beginning_balance_credit'] ?? 0) : '0.00';

        if (bccomp($bbDebit, '0.00', 2) < 0 || bccomp($bbCredit, '0.00', 2) < 0) {
            throw ValidationException::withMessages([
                'beginning_balance_debit' => 'Saldo awal tidak boleh bernilai negatif.',
            ]);
        }

        if (bccomp($bbDebit, '0.00', 2) > 0 && bccomp($bbCredit, '0.00', 2) > 0) {
            throw ValidationException::withMessages([
                'beginning_balance_debit' => 'Saldo awal tidak boleh mengisi Debit dan Kredit sekaligus.',
            ]);
        }

        $meta = $this->coaService->deriveHierarchyMetadata($parent, $level, $fullCode);
        $codeChanged = $fullCode !== $chartOfAccount->code;

        DB::transaction(function () use (
            $chartOfAccount,
            $parent,
            $level,
            $fullCode,
            $validated,
            $meta,
            $bbDebit,
            $bbCredit,
            $request
        ): void {
            $chartOfAccount->update([
                'parent_id' => $parent?->id,
                'level' => $level,
                'code' => $fullCode,
                'parent_account' => $meta['parent_account'],
                'header_account' => $meta['header_account'],
                'sub_header_account' => $meta['sub_header_account'],
                'name' => trim($validated['name']),
                'journal_type' => $validated['journal_type'],
                'normal_balance' => $validated['normal_balance'],
                'groups' => $validated['groups'],
                'is_contra' => CoaCatalog::detectContraAccount($validated['journal_type'], $validated['normal_balance']),
                'is_postable' => $meta['is_postable'],
                'beginning_balance_debit' => $bbDebit,
                'beginning_balance_credit' => $bbCredit,
                'beginning_balance_date' => $level === 5 ? (! empty($validated['beginning_balance_date']) ? $validated['beginning_balance_date'] : $chartOfAccount->beginning_balance_date?->format('Y-m-d')) : null,
                'description' => isset($validated['description']) && trim($validated['description']) !== '' ? trim($validated['description']) : null,
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'updated_by' => $request->user()?->id,
            ]);
        });

        if ($parentChanged || $codeChanged) {
            $this->coaService->rebuildNestedSet($companyId);
        }

        return back()->with('success', "Perkiraan ({$chartOfAccount->code}) {$chartOfAccount->name} berhasil diperbarui.");
    }

    public function move(Request $request, ChartOfAccount $chartOfAccount): RedirectResponse
    {
        $validated = $request->validate([
            'direction' => ['required', 'string', Rule::in(['up', 'down'])],
        ]);

        $moved = $this->coaService->moveSibling($chartOfAccount, $validated['direction']);

        if (! $moved) {
            return back()->with('error', 'Posisi akun sudah berada di batas paling atas atau paling bawah dalam kelompoknya.');
        }

        $label = $validated['direction'] === 'up' ? 'ke atas' : 'ke bawah';

        return back()->with('success', "Posisi ({$chartOfAccount->code}) berhasil digeser {$label}.");
    }

    public function destroy(ChartOfAccount $chartOfAccount): RedirectResponse
    {
        if ($chartOfAccount->children()->exists()) {
            return back()->with('error', "Perkiraan ({$chartOfAccount->code}) {$chartOfAccount->name} tidak dapat dihapus karena masih memiliki sub-akun di bawahnya.");
        }

        $companyId = (int) $chartOfAccount->company_id;
        $label = "({$chartOfAccount->code}) {$chartOfAccount->name}";

        DB::transaction(function () use ($chartOfAccount): void {
            $chartOfAccount->delete();
        });

        $this->coaService->rebuildNestedSet($companyId);

        return back()->with('success', "Perkiraan {$label} berhasil dihapus.");
    }

    public function export(Request $request): StreamedResponse
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        /** @var Company $company */
        $company = $resolved['activeCompany'] ?? Company::query()->firstOrFail();

        return $this->excelService->exportCoa($company);
    }
}
