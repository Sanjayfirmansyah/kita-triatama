<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->prefix('warehouse')->name('warehouse.')->group(function () {
    Route::get('/', fn () => Inertia::render('modules/placeholder', [
        'moduleKey' => 'warehouse',
        'moduleName' => 'Warehouse',
    ]))->name('index');
});
