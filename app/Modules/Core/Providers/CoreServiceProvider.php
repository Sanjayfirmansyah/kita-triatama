<?php

namespace Modules\Core\Providers;

use Illuminate\Support\ServiceProvider;
use Modules\Core\Contracts\UserDirectoryInterface;
use Modules\Core\Services\UserDirectoryService;

class CoreServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(UserDirectoryInterface::class, UserDirectoryService::class);
    }
}
