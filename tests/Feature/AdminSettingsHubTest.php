<?php

namespace Tests\Feature;

use App\Models\ClinicScheduleException;
use App\Models\HealthInsurance;
use App\Models\Specialty;
use App\Services\ClinicScheduleService;
use App\Services\SettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** Configuración hub (d57): grouped entries with a live summary, only for granted categories. */
class AdminSettingsHubTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        Carbon::setTestNow(Carbon::parse('2026-12-03 10:00:00'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_super_admin_sees_every_category_with_its_live_summary(): void
    {
        HealthInsurance::factory()->count(3)->create();
        app(ClinicScheduleService::class)->update([1, 2, 3, 4, 5], [['start' => '08:00', 'end' => '20:00']]);
        ClinicScheduleException::query()->create(['date' => '2026-12-02', 'closed' => true]);
        ClinicScheduleException::query()->create(['date' => '2026-12-03', 'closed' => true]);
        ClinicScheduleException::query()->create([
            'date' => '2026-12-24',
            'closed' => false,
            'opens_at' => '08:00:00',
            'closes_at' => '13:00:00',
            'label' => 'Nochebuena',
        ]);

        $this->actingAs($this->makeSuperAdmin())
            ->get('/admin/configuracion')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Settings')
                ->where('overview.specialties', Specialty::query()->count())
                ->where('overview.healthInsurances', 3)
                ->where('overview.clinic.openDays', [1, 2, 3, 4, 5])
                ->where('overview.clinic.opensAt', '08:00')
                ->where('overview.clinic.closesAt', '20:00')
                // Past exceptions do not count; today and later do.
                ->where('overview.clinic.upcomingExceptions', 2));
    }

    public function test_summary_follows_catalog_changes(): void
    {
        $super = $this->makeSuperAdmin();
        $before = Specialty::query()->count();
        Specialty::query()->create(['name' => 'Oftalmología']);

        $this->actingAs($super)
            ->get('/admin/configuracion')
            ->assertInertia(fn ($page) => $page
                ->where('overview.specialties', $before + 1)
                ->where('overview.healthInsurances', 0)
                ->where('overview.clinic.openDays', [1, 2, 3, 4, 5, 6, 7])
                ->where('overview.clinic.upcomingExceptions', 0));
    }

    public function test_health_insurances_and_clinic_are_hidden_without_their_permissions(): void
    {
        $user = $this->makeAdmin();
        $user->givePermissionTo('specialties.manage');

        $this->actingAs($user)
            ->get('/admin/configuracion')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Settings')
                ->has('overview.specialties')
                ->missing('overview.healthInsurances')
                ->missing('overview.clinic'));
    }

    public function test_clinic_is_hidden_without_clinic_manage(): void
    {
        $user = $this->makeAdmin();
        $user->givePermissionTo(['specialties.manage', 'health_insurances.manage']);

        $this->actingAs($user)
            ->get('/admin/configuracion')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('overview.specialties')
                ->has('overview.healthInsurances')
                ->missing('overview.clinic'));
    }

    public function test_health_insurances_entry_is_shown_with_clinic_but_specialties_needs_its_own_permission(): void
    {
        $user = $this->makeAdmin();
        $user->givePermissionTo(['health_insurances.manage', 'clinic.manage']);

        $this->assertSame(
            ['healthInsurances', 'clinic'],
            array_keys(app(SettingsService::class)->overview($user)),
        );

        $this->assertSame([], app(SettingsService::class)->overview($this->makeAdmin()));
    }
}
