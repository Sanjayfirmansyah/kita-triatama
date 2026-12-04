<?php

use Illuminate\Support\Facades\Route;

// API routes per module are auto-loaded by App\Providers\ModuleServiceProvider.
Route::get('/health', fn () => response()->json(['status' => 'ok']));
