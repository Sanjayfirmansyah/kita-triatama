<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->prefix('marketing')->name('marketing.')->group(function () {
    Route::get('/', fn () => Inertia::render('modules/placeholder', [
        'moduleKey' => 'marketing',
        'moduleName' => 'Marketing',
    ]))->name('index');
});
