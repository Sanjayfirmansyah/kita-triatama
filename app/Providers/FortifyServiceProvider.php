<?php

namespace App\Providers;

use App\Actions\Fortify\ResetUserPassword;
use App\Actions\Fortify\UpdateUserPassword;
use App\Actions\Fortify\UpdateUserProfileInformation;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Actions\RedirectIfTwoFactorAuthenticatable;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\LogoutResponse as LogoutResponseContract;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse as TwoFactorLoginResponseContract;
use Laravel\Fortify\Fortify;
use Shared\Services\TurnstileVerifier;

class FortifyServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Fortify::updateUserProfileInformationUsing(UpdateUserProfileInformation::class);
        Fortify::updateUserPasswordsUsing(UpdateUserPassword::class);
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::redirectUserForTwoFactorAuthenticationUsing(RedirectIfTwoFactorAuthenticatable::class);

        Fortify::loginView(fn () => Inertia::render('auth/login'));
        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor'));
        Fortify::requestPasswordResetLinkView(fn () => Inertia::render('auth/forgot-password'));
        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->string('email')->toString(),
            'token' => $request->route('token'),
        ]));
        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));

        $resolveLoginRedirect = static function (): string {
            $fallback = route('dashboard');
            $target = redirect()->intended(Fortify::redirects('login', $fallback))->getTargetUrl();
            $path = (string) parse_url($target, PHP_URL_PATH);

            if (in_array($path, ['', '/', '/login', '/logout', '/favicon.ico'], true)) {
                return $fallback;
            }

            return $target;
        };

        $this->app->singleton(LoginResponseContract::class, fn () => new class($resolveLoginRedirect) implements LoginResponseContract {
            public function __construct(private readonly \Closure $resolveTarget) {}

            public function toResponse($request)
            {
                $target = ($this->resolveTarget)();

                if ($request->header('X-Inertia')) {
                    return Inertia::location($target);
                }

                return $request->wantsJson()
                    ? response()->json(['two_factor' => false])
                    : redirect()->to($target);
            }
        });

        $this->app->singleton(TwoFactorLoginResponseContract::class, fn () => new class($resolveLoginRedirect) implements TwoFactorLoginResponseContract {
            public function __construct(private readonly \Closure $resolveTarget) {}

            public function toResponse($request)
            {
                $target = ($this->resolveTarget)();

                if ($request->header('X-Inertia')) {
                    return Inertia::location($target);
                }

                return $request->wantsJson()
                    ? new JsonResponse('', 204)
                    : redirect()->to($target);
            }
        });

        $this->app->singleton(LogoutResponseContract::class, fn () => new class implements LogoutResponseContract {
            public function toResponse($request)
            {
                $target = route('login');

                if ($request->header('X-Inertia')) {
                    return Inertia::location($target);
                }

                return $request->wantsJson()
                    ? new JsonResponse('', 204)
                    : redirect()->to($target);
            }
        });

        Fortify::authenticateUsing(function (Request $request) {
            $verifier = app(TurnstileVerifier::class);
            if (! $verifier->verify($request->input('cf_turnstile_response'), $request->ip())) {
                throw ValidationException::withMessages([
                    'cf_turnstile_response' => ['Verifikasi Cloudflare Turnstile gagal. Silakan ulangi.'],
                ]);
            }

            $user = User::where('email', Str::lower((string) $request->input(Fortify::username())))->first();

            if ($user && Hash::check((string) $request->input('password'), $user->password)) {
                return $user;
            }

            return null;
        });

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower((string) $request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });
    }
}
