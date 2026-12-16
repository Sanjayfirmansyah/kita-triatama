<?php

use Illuminate\Support\Facades\Route;
use Modules\Accounting\Http\Controllers\AccountingDashboardController;
use Modules\Accounting\Http\Controllers\BankJournalController;
use Modules\Accounting\Http\Controllers\BeginningBalancesController;
use Modules\Accounting\Http\Controllers\ChartOfAccountsController;
use Modules\Accounting\Http\Controllers\JournalMonitoringController;
use Modules\Accounting\Http\Controllers\NeracaReportsController;

Route::middleware(['auth'])->prefix('accounting')->name('accounting.')->group(function () {
    Route::get('/', AccountingDashboardController::class)
        ->middleware('permission:accounting.view')
        ->name('index');

    Route::prefix('bank')->name('bank.')->middleware('permission:accounting.view')->group(function () {
        Route::middleware('permission:master.bank_accounts.view')->group(function () {
            Route::get('/', [BankJournalController::class, 'index'])->name('index');
            Route::get('/accounts', [BankJournalController::class, 'accounts'])->name('accounts');
            Route::get('/destinations', [BankJournalController::class, 'destinations'])->name('destinations');
            Route::post('/', [BankJournalController::class, 'store'])
                ->middleware('permission:accounting.journals.manage')
                ->name('store');
        });
    });

    Route::get('/monitoring/journals', JournalMonitoringController::class)
        ->middleware('permission:accounting.reports.view')
        ->name('monitoring.journals');
    Route::get('/monitoring/journals/parties', [JournalMonitoringController::class, 'parties'])
        ->middleware('permission:accounting.reports.view')
        ->name('monitoring.journals.parties');
    Route::post('/monitoring/journals/posting', [JournalMonitoringController::class, 'postBatch'])
        ->middleware(['permission:accounting.reports.view', 'permission:accounting.journals.manage'])
        ->name('monitoring.journals.posting');
    Route::get('/monitoring/journals/{journal}', [JournalMonitoringController::class, 'show'])
        ->whereNumber('journal')
        ->middleware('permission:accounting.reports.view')
        ->name('monitoring.journals.show');
    Route::get('/monitoring/journals/{journal}/accounts', [JournalMonitoringController::class, 'accounts'])
        ->whereNumber('journal')
        ->middleware(['permission:accounting.reports.view', 'permission:accounting.journals.manage'])
        ->name('monitoring.journals.accounts');
    Route::patch('/monitoring/journals/{journal}', [JournalMonitoringController::class, 'update'])
        ->whereNumber('journal')
        ->middleware(['permission:accounting.reports.view', 'permission:accounting.journals.manage'])
        ->name('monitoring.journals.update');

    Route::get('/coa', [ChartOfAccountsController::class, 'index'])
        ->middleware('permission:accounting.coa.view')
        ->name('coa.index');
    Route::get('/coa/parents', [ChartOfAccountsController::class, 'parents'])
        ->middleware('permission:accounting.coa.view')
        ->name('coa.parents');
    Route::get('/coa/next-code', [ChartOfAccountsController::class, 'nextCode'])
        ->middleware('permission:accounting.coa.view')
        ->name('coa.next-code');
    Route::get('/coa/export', [ChartOfAccountsController::class, 'export'])
        ->middleware('permission:accounting.coa.view')
        ->name('coa.export');
    Route::post('/coa', [ChartOfAccountsController::class, 'store'])
        ->middleware('permission:accounting.coa.manage')
        ->name('coa.store');
    Route::put('/coa/{chartOfAccount}', [ChartOfAccountsController::class, 'update'])
        ->middleware('permission:accounting.coa.manage')
        ->name('coa.update');
    Route::patch('/coa/{chartOfAccount}/move', [ChartOfAccountsController::class, 'move'])
        ->middleware('permission:accounting.coa.manage')
        ->name('coa.move');
    Route::delete('/coa/{chartOfAccount}', [ChartOfAccountsController::class, 'destroy'])
        ->middleware('permission:accounting.coa.manage')
        ->name('coa.destroy');

    Route::get('/beginning-balances', [BeginningBalancesController::class, 'index'])
        ->middleware('permission:accounting.beginning_balance.view')
        ->name('beginning-balances.index');
    Route::get('/beginning-balances/template', [BeginningBalancesController::class, 'template'])
        ->middleware('permission:accounting.beginning_balance.view')
        ->name('beginning-balances.template');
    Route::put('/beginning-balances/{chartOfAccount}', [BeginningBalancesController::class, 'update'])
        ->middleware('permission:accounting.beginning_balance.manage')
        ->name('beginning-balances.update');
    Route::post('/beginning-balances/import', [BeginningBalancesController::class, 'import'])
        ->middleware('permission:accounting.beginning_balance.manage')
        ->name('beginning-balances.import');

    Route::prefix('reports')->name('reports.')->middleware('permission:accounting.reports.view')->group(function () {
        Route::get('/balance-sheet', [NeracaReportsController::class, 'balanceSheet'])->name('balance-sheet');
        Route::get('/balance-sheet/export', [NeracaReportsController::class, 'exportBalanceSheet'])->name('balance-sheet.export');
        Route::get('/trial-balance', [NeracaReportsController::class, 'trialBalance'])->name('trial-balance');
        Route::get('/trial-balance/export', [NeracaReportsController::class, 'exportTrialBalance'])->name('trial-balance.export');
        Route::get('/worksheet', [NeracaReportsController::class, 'worksheet'])->name('worksheet');
        Route::get('/worksheet/export', [NeracaReportsController::class, 'exportWorksheet'])->name('worksheet.export');
    });
});
