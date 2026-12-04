<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->prefix('production')->name('production.')->group(function () {
    Route::get('/', fn () => Inertia::render('modules/placeholder', [
        'moduleKey' => 'production',
        'moduleName' => 'Production',
    ]))->name('index');
});
