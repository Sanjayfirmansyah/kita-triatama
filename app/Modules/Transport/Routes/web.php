<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->prefix('transport')->name('transport.')->group(function () {
    Route::get('/', fn () => Inertia::render('modules/placeholder', [
        'moduleKey' => 'transport',
        'moduleName' => 'Transport',
    ]))->name('index');
});
