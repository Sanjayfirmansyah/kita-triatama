<?php

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Modules\Core\Http\Controllers\DashboardController;
use Modules\Core\Http\Controllers\MenusController;
use Modules\Core\Http\Controllers\RolesController;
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
        Route::post('/users', [UsersController::class, 'store'])
            ->middleware('permission:core.users.manage')
            ->name('users.store');
        Route::put('/users/{user}', [UsersController::class, 'update'])
            ->middleware('permission:core.users.manage')
            ->name('users.update');
        Route::delete('/users/{user}', [UsersController::class, 'destroy'])
            ->middleware('permission:core.users.manage')
            ->name('users.destroy');

        Route::get('/roles', [RolesController::class, 'index'])
            ->middleware('permission:core.roles.view')
            ->name('roles.index');
        Route::post('/roles', [RolesController::class, 'store'])
            ->middleware('permission:core.roles.manage')
            ->name('roles.store');
        Route::put('/roles/{role}', [RolesController::class, 'update'])
            ->middleware('permission:core.roles.manage')
            ->name('roles.update');
        Route::delete('/roles/{role}', [RolesController::class, 'destroy'])
            ->middleware('permission:core.roles.manage')
            ->name('roles.destroy');
        Route::post('/permissions', [RolesController::class, 'storePermission'])
            ->middleware('permission:core.roles.manage')
            ->name('permissions.store');

        Route::get('/menus', [MenusController::class, 'index'])
            ->middleware('permission:core.menus.view')
            ->name('menus.index');
        Route::post('/menus', [MenusController::class, 'store'])
            ->middleware('permission:core.menus.manage')
            ->name('menus.store');
        Route::put('/menus/{menu}', [MenusController::class, 'update'])
            ->middleware('permission:core.menus.manage')
            ->name('menus.update');
        Route::patch('/menus/{menu}/toggle', [MenusController::class, 'toggle'])
            ->middleware('permission:core.menus.manage')
            ->name('menus.toggle');
        Route::delete('/menus/{menu}', [MenusController::class, 'destroy'])
            ->middleware('permission:core.menus.manage')
            ->name('menus.destroy');

        Route::get('/security', [SecurityController::class, 'index'])
            ->name('security.index');
    });
});
