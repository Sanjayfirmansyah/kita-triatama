<?php

namespace Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Core\Contracts\UserDirectoryInterface;
use Shared\Support\ModuleRegistry;
use Spatie\Activitylog\Models\Activity;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class DashboardController extends Controller
{
    public function __invoke(UserDirectoryInterface $userDirectory): Response
    {
        $recentActivities = Activity::query()
            ->with('causer')
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Activity $activity) => [
                'id' => $activity->id,
                'description' => $activity->description,
                'event' => $activity->event ?? '-',
                'causer' => $activity->causer?->name ?? 'System',
                'created_at' => $activity->created_at?->diffForHumans() ?? '-',
            ]);

        return Inertia::render('dashboard/index', [
            'stats' => [
                'users' => $userDirectory->countUsers(),
                'roles' => Role::query()->count(),
                'permissions' => Permission::query()->count(),
                'activities' => Activity::query()->count(),
            ],
            'modules' => ModuleRegistry::all(),
            'recentActivities' => $recentActivities,
        ]);
    }
}
