<?php

namespace Modules\Master\Providers;

use Illuminate\Support\ServiceProvider;
use Modules\Master\Contracts\MasterDirectoryInterface;
use Modules\Master\Services\MasterDirectoryService;

class MasterServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(MasterDirectoryInterface::class, MasterDirectoryService::class);
    }
}
