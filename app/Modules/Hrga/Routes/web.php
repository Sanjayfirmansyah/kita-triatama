<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->prefix('hrga')->name('hrga.')->group(function () {
    Route::get('/', fn () => Inertia::render('modules/placeholder', [
        'moduleKey' => 'hrga',
        'moduleName' => 'HRGA & KPI',
    ]))->name('index');
});
