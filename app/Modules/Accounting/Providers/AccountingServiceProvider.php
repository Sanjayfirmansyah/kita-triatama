<?php

namespace Modules\Accounting\Providers;

use Illuminate\Support\ServiceProvider;
use Modules\Accounting\Console\Commands\SyncLegacyCoaCommand;
use Modules\Accounting\Console\Commands\SyncLegacyJournalsCommand;

class AccountingServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        if ($this->app->runningInConsole()) {
            $this->commands([
                SyncLegacyCoaCommand::class,
                SyncLegacyJournalsCommand::class,
            ]);
        }
    }
}
