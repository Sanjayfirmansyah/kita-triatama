<?php

namespace Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Core\Contracts\UserDirectoryInterface;

class UsersController extends Controller
{
    public function index(Request $request, UserDirectoryInterface $userDirectory): Response
    {
        $search = $request->string('search')->trim()->toString();

        return Inertia::render('modules/core/users/index', [
            'users' => $userDirectory->listUsers($search !== '' ? $search : null),
            'filters' => [
                'search' => $search,
            ],
        ]);
    }
}
