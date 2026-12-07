<?php

namespace Modules\Accounting\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Accounting\Models\Journal;
use Modules\Accounting\Services\CoaService;
use Modules\Master\Models\Company;

class AccountingDashboardController extends Controller
{
    public function __invoke(Request $request, CoaService $coaService): Response
    {
        $user = $request->user();
        $isSuperAdmin = $user?->hasRole('super-admin') ?? false;

        $companies = Company::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->get(['id', 'code', 'name', 'legal_name', 'legacy_prefix']);

        $companySummaries = $companies
            ->map(function (Company $company) use ($coaService): array {
                $companyId = (int) $company->id;
                $summary = $coaService->getBeginningBalanceSummary($companyId);
                $journalsCount = Journal::query()->where('company_id', $companyId)->count();
                $draftCount = Journal::query()->where('company_id', $companyId)->where('status', 'draft')->count();
                $latestDate = Journal::query()->where('company_id', $companyId)->max('journal_date');

                return [
                    'id' => $companyId,
                    'code' => $company->code,
                    'name' => $company->name,
                    'legal_name' => $company->legal_name,
                    'legacy_prefix' => $company->legacy_prefix,
                    'total_accounts' => $summary['total_accounts'],
                    'total_level5' => $summary['total_level5'],
                    'filled_count' => $summary['filled_count'],
                    'total_debit' => $summary['total_debit'],
                    'total_credit' => $summary['total_credit'],
                    'difference' => $summary['difference'],
                    'is_balanced' => $summary['is_balanced'],
                    'duplicate_code_count' => $summary['duplicate_code_count'],
                    'journals_count' => $journalsCount,
                    'draft_journals_count' => $draftCount,
                    'latest_journal_date' => $latestDate ? substr((string) $latestDate, 0, 10) : null,
                ];
            })
            ->values()
            ->all();

        return Inertia::render('modules/accounting/index', [
            'companySummaries' => $companySummaries,
            'access' => [
                'coa' => $isSuperAdmin || (bool) $user?->can('accounting.coa.view'),
                'beginning_balance' => $isSuperAdmin || (bool) $user?->can('accounting.beginning_balance.view'),
                'reports' => $isSuperAdmin || (bool) $user?->can('accounting.reports.view'),
            ],
        ]);
    }
}
