<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->prefix('master')->name('master.')->group(function () {
    Route::get('/', fn () => Inertia::render('modules/placeholder', [
        'moduleKey' => 'master',
        'moduleName' => 'Master Data',
    ]))->name('index');
});
