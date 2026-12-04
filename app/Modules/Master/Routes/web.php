<?php

use Illuminate\Support\Facades\Route;
use Modules\Master\Http\Controllers\BankAccountsController;
use Modules\Master\Http\Controllers\BranchesController;
use Modules\Master\Http\Controllers\CompaniesController;
use Modules\Master\Http\Controllers\DepartmentsController;
use Modules\Master\Http\Controllers\MasterDashboardController;

Route::middleware(['auth'])->prefix('master')->name('master.')->group(function () {
    Route::get('/', MasterDashboardController::class)
        ->middleware('permission:master.view')
        ->name('index');

    Route::get('/companies', [CompaniesController::class, 'index'])
        ->middleware('permission:master.companies.view')
        ->name('companies.index');
    Route::post('/companies', [CompaniesController::class, 'store'])
        ->middleware('permission:master.companies.manage')
        ->name('companies.store');
    Route::put('/companies/{company}', [CompaniesController::class, 'update'])
        ->middleware('permission:master.companies.manage')
        ->name('companies.update');
    Route::delete('/companies/{company}', [CompaniesController::class, 'destroy'])
        ->middleware('permission:master.companies.manage')
        ->name('companies.destroy');

    Route::get('/branches', [BranchesController::class, 'index'])
        ->middleware('permission:master.branches.view')
        ->name('branches.index');
    Route::post('/branches', [BranchesController::class, 'store'])
        ->middleware('permission:master.branches.manage')
        ->name('branches.store');
    Route::put('/branches/{branch}', [BranchesController::class, 'update'])
        ->middleware('permission:master.branches.manage')
        ->name('branches.update');
    Route::delete('/branches/{branch}', [BranchesController::class, 'destroy'])
        ->middleware('permission:master.branches.manage')
        ->name('branches.destroy');

    Route::get('/departments', [DepartmentsController::class, 'index'])
        ->middleware('permission:master.departments.view')
        ->name('departments.index');
    Route::post('/departments', [DepartmentsController::class, 'store'])
        ->middleware('permission:master.departments.manage')
        ->name('departments.store');
    Route::put('/departments/{department}', [DepartmentsController::class, 'update'])
        ->middleware('permission:master.departments.manage')
        ->name('departments.update');
    Route::delete('/departments/{department}', [DepartmentsController::class, 'destroy'])
        ->middleware('permission:master.departments.manage')
        ->name('departments.destroy');

    Route::get('/bank-accounts', [BankAccountsController::class, 'index'])
        ->middleware('permission:master.bank_accounts.view')
        ->name('bank-accounts.index');
    Route::post('/bank-accounts', [BankAccountsController::class, 'store'])
        ->middleware('permission:master.bank_accounts.manage')
        ->name('bank-accounts.store');
    Route::put('/bank-accounts/{bankAccount}', [BankAccountsController::class, 'update'])
        ->middleware('permission:master.bank_accounts.manage')
        ->name('bank-accounts.update');
    Route::delete('/bank-accounts/{bankAccount}', [BankAccountsController::class, 'destroy'])
        ->middleware('permission:master.bank_accounts.manage')
        ->name('bank-accounts.destroy');
});
