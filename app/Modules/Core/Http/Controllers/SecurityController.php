<?php

namespace Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SecurityController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $hasSecret = ! is_null($user->two_factor_secret);
        $confirmed = ! is_null($user->two_factor_confirmed_at);

        return Inertia::render('modules/core/security', [
            'twoFactor' => [
                'enabled' => $hasSecret,
                'confirmed' => $confirmed,
                'qrCodeSvg' => $hasSecret ? $user->twoFactorQrCodeSvg() : null,
                'recoveryCodes' => $hasSecret ? $user->recoveryCodes() : [],
            ],
        ]);
    }
}
