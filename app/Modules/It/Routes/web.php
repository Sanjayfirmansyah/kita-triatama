<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Modules\It\Http\Controllers\ManagementDashboardController;

Route::middleware(['auth'])->group(function () {
    Route::get('/dasboardManagement', [ManagementDashboardController::class, 'index'])
        ->name('it.management-dashboard');
    Route::get('/dasboardManagement/tasks', [ManagementDashboardController::class, 'tasks'])
        ->name('it.management-dashboard.tasks');
    Route::post('/dasboardManagement/sync', [ManagementDashboardController::class, 'sync'])
        ->name('it.management-dashboard.sync');
    Route::patch('/dasboardManagement/tasks/{clickupId}/notes', [ManagementDashboardController::class, 'updateTaskNotes'])
        ->name('it.management-dashboard.tasks.notes');
    Route::get('/dasboardManagement/export', [ManagementDashboardController::class, 'exportCsv'])
        ->name('it.management-dashboard.export');

    Route::redirect('/dashboard-management', '/dasboardManagement');

    Route::prefix('it')->name('it.')->group(function () {
        Route::get('/', fn () => Inertia::render('modules/placeholder', [
            'moduleKey' => 'it',
            'moduleName' => 'IT & Integrasi',
        ]))->name('index');
    });
});
