<?php

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Modules\Core\Http\Controllers\DashboardController;
use Modules\Core\Http\Controllers\SecurityController;
use Modules\Core\Http\Controllers\UsersController;

Route::get('/', function () {
    return Auth::check()
        ? redirect()->route('dashboard')
        : redirect()->route('login');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    Route::prefix('core')->name('core.')->group(function () {
        Route::get('/users', [UsersController::class, 'index'])
            ->middleware('permission:core.users.view')
            ->name('users.index');
        Route::get('/security', [SecurityController::class, 'index'])
            ->name('security.index');
    });
});
