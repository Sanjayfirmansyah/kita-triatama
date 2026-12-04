<?php

namespace Modules\Master\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Master\Contracts\MasterDirectoryInterface;

class MasterDashboardController extends Controller
{
    public function __invoke(Request $request, MasterDirectoryInterface $masterDirectory): Response
    {
        $user = $request->user();

        return Inertia::render('modules/master/index', [
            'counts' => $masterDirectory->summaryCounts(),
            'access' => [
                'companies' => (bool) $user?->can('master.companies.view'),
                'branches' => (bool) $user?->can('master.branches.view'),
                'departments' => (bool) $user?->can('master.departments.view'),
                'bank_accounts' => (bool) $user?->can('master.bank_accounts.view'),
            ],
        ]);
    }
}
