<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CoreSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CoreBaseTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_redirected_from_dashboard_to_login(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_login_page_renders_inertia_component(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('auth/login'));
    }

    public function test_superadmin_can_access_dashboard_users_and_security(): void
    {
        $this->seed(CoreSeeder::class);
        $user = User::where('email', 'superadmin@triatama.id')->firstOrFail();

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard/index')
                ->where('stats.users', 1)
            );

        $this->actingAs($user)
            ->get('/core/users')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('modules/core/users/index'));

        $this->actingAs($user)
            ->get('/core/security')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('modules/core/security'));
    }

    public function test_sanctum_api_me_endpoint_protects_and_returns_user(): void
    {
        $this->getJson('/api/v1/me')->assertUnauthorized();

        $this->seed(CoreSeeder::class);
        $user = User::where('email', 'superadmin@triatama.id')->firstOrFail();

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('email', 'superadmin@triatama.id');
    }

    public function test_superadmin_can_login_and_logout_via_fortify(): void
    {
        $this->seed(CoreSeeder::class);

        $this->post('/login', [
            'email' => 'superadmin@triatama.id',
            'password' => '12345678',
        ])->assertRedirect('/dashboard');

        $this->assertAuthenticated();

        $this->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('dashboard/index'));

        $this->post('/logout')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_inertia_login_and_logout_return_location_redirect(): void
    {
        $this->seed(CoreSeeder::class);

        $this->withHeader('X-Inertia', 'true')
            ->post('/login', [
                'email' => 'superadmin@triatama.id',
                'password' => '12345678',
            ])
            ->assertStatus(409)
            ->assertHeader('X-Inertia-Location', route('dashboard'));

        $this->assertAuthenticated();

        $this->withHeader('X-Inertia', 'true')
            ->post('/logout')
            ->assertStatus(409)
            ->assertHeader('X-Inertia-Location', route('login'));

        $this->assertGuest();
    }
}
