<?php

use Illuminate\Support\Facades\Route;
use Modules\Accounting\Http\Controllers\AccountingDashboardController;
use Modules\Accounting\Http\Controllers\BeginningBalancesController;
use Modules\Accounting\Http\Controllers\ChartOfAccountsController;

Route::middleware(['auth'])->prefix('accounting')->name('accounting.')->group(function () {
    Route::get('/', AccountingDashboardController::class)
        ->middleware('permission:accounting.view')
        ->name('index');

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
});
