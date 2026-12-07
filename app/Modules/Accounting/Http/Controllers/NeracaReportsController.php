<?php

namespace Modules\Accounting\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Accounting\Services\CoaService;
use Modules\Accounting\Services\NeracaExcelService;
use Modules\Accounting\Services\NeracaReportService;
use Modules\Master\Models\Company;
use Symfony\Component\HttpFoundation\StreamedResponse;

class NeracaReportsController extends Controller
{
    public function __construct(
        private readonly CoaService $coaService,
        private readonly NeracaReportService $reportService,
        private readonly NeracaExcelService $excelService,
    ) {}

    public function balanceSheet(Request $request): Response
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        $activeCompanyId = $resolved['activeCompanyId'];

        $latestDate = $activeCompanyId ? $this->reportService->getLatestJournalDate($activeCompanyId) : null;
        $asOf = $this->resolveDateParam($request->query('as_of'), $latestDate ?? now()->toDateString());
        $isGlobal = $request->boolean('global', false);
        $includeDraft = $request->boolean('include_draft', false);

        $report = $activeCompanyId
            ? $this->reportService->getBalanceSheet($activeCompanyId, $asOf, $includeDraft)
            : null;

        return Inertia::render('modules/accounting/reports/balance-sheet', [
            'companies' => $resolved['companies'],
            'activeCompanyId' => $activeCompanyId,
            'latestJournalDate' => $latestDate,
            'filters' => [
                'as_of' => $asOf,
                'global' => $isGlobal,
                'include_draft' => $includeDraft,
            ],
            'report' => $report,
        ]);
    }

    public function exportBalanceSheet(Request $request): StreamedResponse
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        /** @var Company $company */
        $company = $resolved['activeCompany'] ?? Company::query()->firstOrFail();

        $latestDate = $this->reportService->getLatestJournalDate((int) $company->id);
        $asOf = $this->resolveDateParam($request->query('as_of'), $latestDate ?? now()->toDateString());
        $isGlobal = $request->boolean('global', false);
        $includeDraft = $request->boolean('include_draft', false);

        $report = $this->reportService->getBalanceSheet((int) $company->id, $asOf, $includeDraft);

        return $this->excelService->exportBalanceSheet($company, $report, $isGlobal);
    }

    public function trialBalance(Request $request): Response
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        $activeCompanyId = $resolved['activeCompanyId'];

        $latestDate = $activeCompanyId ? $this->reportService->getLatestJournalDate($activeCompanyId) : null;
        $asOf = $this->resolveDateParam($request->query('as_of'), $latestDate ?? now()->toDateString());
        $includeDraft = $request->boolean('include_draft', false);
        $onlyActive = $request->has('only_active') ? $request->boolean('only_active') : true;

        $report = $activeCompanyId
            ? $this->reportService->getTrialBalance($activeCompanyId, $asOf, $includeDraft, $onlyActive)
            : null;

        return Inertia::render('modules/accounting/reports/trial-balance', [
            'companies' => $resolved['companies'],
            'activeCompanyId' => $activeCompanyId,
            'latestJournalDate' => $latestDate,
            'filters' => [
                'as_of' => $asOf,
                'include_draft' => $includeDraft,
                'only_active' => $onlyActive,
            ],
            'report' => $report,
        ]);
    }

    public function exportTrialBalance(Request $request): StreamedResponse
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        /** @var Company $company */
        $company = $resolved['activeCompany'] ?? Company::query()->firstOrFail();

        $latestDate = $this->reportService->getLatestJournalDate((int) $company->id);
        $asOf = $this->resolveDateParam($request->query('as_of'), $latestDate ?? now()->toDateString());
        $includeDraft = $request->boolean('include_draft', false);
        $onlyActive = $request->has('only_active') ? $request->boolean('only_active') : true;

        $report = $this->reportService->getTrialBalance((int) $company->id, $asOf, $includeDraft, $onlyActive);

        return $this->excelService->exportTrialBalance($company, $report);
    }

    public function worksheet(Request $request): Response
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        $activeCompanyId = $resolved['activeCompanyId'];

        $latestDate = $activeCompanyId ? $this->reportService->getLatestJournalDate($activeCompanyId) : null;
        $defaultEnd = $latestDate ?? now()->toDateString();
        $defaultFrom = substr($defaultEnd, 0, 4).'-01-01';

        $dateFrom = $this->resolveDateParam($request->query('date_from'), $defaultFrom);
        $dateEnd = $this->resolveDateParam($request->query('date_end'), $defaultEnd);
        if ($dateFrom > $dateEnd) {
            [$dateFrom, $dateEnd] = [$dateEnd, $dateFrom];
        }

        $includeDraft = $request->boolean('include_draft', false);
        $onlyActive = $request->has('only_active') ? $request->boolean('only_active') : true;

        $report = $activeCompanyId
            ? $this->reportService->getWorksheet($activeCompanyId, $dateFrom, $dateEnd, $includeDraft, $onlyActive)
            : null;

        return Inertia::render('modules/accounting/reports/worksheet', [
            'companies' => $resolved['companies'],
            'activeCompanyId' => $activeCompanyId,
            'latestJournalDate' => $latestDate,
            'filters' => [
                'date_from' => $dateFrom,
                'date_end' => $dateEnd,
                'include_draft' => $includeDraft,
                'only_active' => $onlyActive,
            ],
            'report' => $report,
        ]);
    }

    public function exportWorksheet(Request $request): StreamedResponse
    {
        $resolved = $this->coaService->resolveActiveCompany($request);
        /** @var Company $company */
        $company = $resolved['activeCompany'] ?? Company::query()->firstOrFail();

        $latestDate = $this->reportService->getLatestJournalDate((int) $company->id);
        $defaultEnd = $latestDate ?? now()->toDateString();
        $defaultFrom = substr($defaultEnd, 0, 4).'-01-01';

        $dateFrom = $this->resolveDateParam($request->query('date_from'), $defaultFrom);
        $dateEnd = $this->resolveDateParam($request->query('date_end'), $defaultEnd);
        if ($dateFrom > $dateEnd) {
            [$dateFrom, $dateEnd] = [$dateEnd, $dateFrom];
        }

        $includeDraft = $request->boolean('include_draft', false);
        $onlyActive = $request->has('only_active') ? $request->boolean('only_active') : true;

        $report = $this->reportService->getWorksheet((int) $company->id, $dateFrom, $dateEnd, $includeDraft, $onlyActive);

        return $this->excelService->exportWorksheet($company, $report);
    }

    private function resolveDateParam(mixed $raw, string $fallback): string
    {
        $value = trim((string) ($raw ?? ''));
        if ($value !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1) {
            return $value;
        }

        return $fallback;
    }
}
