<?php

namespace Modules\Accounting\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Accounting\Models\ChartOfAccount;
use Modules\Accounting\Services\CoaExcelService;
use Modules\Accounting\Services\CoaService;
use Modules\Accounting\Support\CoaCatalog;
use Modules\Master\Models\Company;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BeginningBalancesController extends Controller
{
    public function __construct(
        private readonly CoaService $coaService,
        private readonly CoaExcelService $excelService,
    ) {}

    public function index(Request $request): Response
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        $activeCompanyId = $resolved['activeCompanyId'];

        $search = trim((string) $request->query('search', ''));
        $onlyNonZero = $request->boolean('only_nonzero', false);
        $perPage = (int) $request->query('per_page', 45);
        if (! in_array($perPage, [25, 45, 100], true)) {
            $perPage = 45;
        }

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
                ->where('company_id', $activeCompanyId)
                ->where('level', 5);

            if ($search !== '') {
                $query->where(function ($sub) use ($search): void {
                    $sub->where('code', 'like', '%'.$search.'%')
                        ->orWhere('name', 'like', '%'.$search.'%');
                });
            }

            if ($onlyNonZero) {
                $query->where(function ($sub): void {
                    $sub->where('beginning_balance_debit', '>', 0)
                        ->orWhere('beginning_balance_credit', '>', 0);
                });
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
                    'code' => $coa->code,
                    'name' => $coa->name,
                    'journal_type' => $coa->journal_type,
                    'journal_type_label' => CoaCatalog::journalTypeLabel($coa->journal_type),
                    'normal_balance' => $coa->normal_balance,
                    'groups' => $coa->groups,
                    'is_contra' => (bool) $coa->is_contra,
                    'beginning_balance_debit' => (string) $coa->beginning_balance_debit,
                    'beginning_balance_credit' => (string) $coa->beginning_balance_credit,
                    'beginning_balance_date' => $coa->beginning_balance_date?->format('Y-m-d'),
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
        $canManage = ($user?->hasRole('super-admin') ?? false) || (bool) $user?->can('accounting.beginning_balance.manage');

        return Inertia::render('modules/accounting/beginning-balances/index', [
            'accounts' => $rows,
            'pagination' => $pagination,
            'filters' => [
                'search' => $search,
                'only_nonzero' => $onlyNonZero,
                'per_page' => $perPage,
            ],
            'companies' => $resolved['companies'],
            'activeCompanyId' => $activeCompanyId,
            'summary' => $summary,
            'canManage' => $canManage,
        ]);
    }

    public function update(Request $request, ChartOfAccount $chartOfAccount): RedirectResponse
    {
        if ((int) $chartOfAccount->level !== 5) {
            return back()->with('error', 'Saldo awal hanya dapat diubah pada perkiraan Level 5 (akun transaksi).');
        }

        $validated = $request->validate([
            'beginning_balance_debit' => ['nullable'],
            'beginning_balance_credit' => ['nullable'],
            'beginning_balance_date' => ['nullable', 'date'],
        ]);

        $debit = $this->coaService->normalizeDecimal($validated['beginning_balance_debit'] ?? 0);
        $credit = $this->coaService->normalizeDecimal($validated['beginning_balance_credit'] ?? 0);

        if (bccomp($debit, '0.00', 2) < 0 || bccomp($credit, '0.00', 2) < 0) {
            throw ValidationException::withMessages([
                'beginning_balance_debit' => 'Saldo awal tidak boleh bernilai negatif.',
            ]);
        }

        if (bccomp($debit, '0.00', 2) > 0 && bccomp($credit, '0.00', 2) > 0) {
            throw ValidationException::withMessages([
                'beginning_balance_debit' => 'Tidak boleh mengisi Saldo Awal Debit dan Kredit sekaligus.',
            ]);
        }

        $chartOfAccount->update([
            'beginning_balance_debit' => $debit,
            'beginning_balance_credit' => $credit,
            'beginning_balance_date' => ! empty($validated['beginning_balance_date']) ? $validated['beginning_balance_date'] : $chartOfAccount->beginning_balance_date?->format('Y-m-d'),
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Saldo awal ({$chartOfAccount->code}) {$chartOfAccount->name} berhasil diperbarui.");
    }

    public function template(Request $request): StreamedResponse
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        /** @var Company $company */
        $company = $resolved['activeCompany'] ?? Company::query()->firstOrFail();

        return $this->excelService->exportBeginningBalanceTemplate($company);
    }

    public function import(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'company_id' => ['required', 'integer', 'exists:master_companies,id'],
            'file' => ['required', 'file', 'mimes:xlsx,xls', 'max:5120'],
            'beginning_balance_date' => ['nullable', 'date'],
        ]);

        $company = Company::query()->findOrFail((int) $validated['company_id']);

        $result = $this->excelService->importBeginningBalances(
            $company,
            $request->file('file'),
            (int) $request->user()->id,
            $validated['beginning_balance_date'] ?? null
        );

        $summary = $result['summary'];
        $baseMessage = "Import Saldo Awal {$company->name} selesai: {$result['updated']} akun diperbarui"
            .($result['skipped'] > 0 ? ", {$result['skipped']} baris dilewati" : '').'.';

        if (! $summary['is_balanced']) {
            return back()->with(
                'error',
                "{$baseMessage} PERHATIAN: Total Saldo Awal belum balance (Selisih: {$summary['difference']})."
            );
        }

        return back()->with('success', "{$baseMessage} Status: BALANCE (0,00).");
    }
}
