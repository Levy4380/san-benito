<?php

namespace Tests\Feature;

use App\Enums\Permission;
use App\Models\Appointment;
use App\Models\Surgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d53: staff home at GET /admin for admin and super_admin. */
class AdminHomeTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_staff_home_permission_is_only_for_admin_and_super_admin(): void
    {
        $this->assertContains(Permission::StaffHome, Permission::forRole('admin'));
        $this->assertContains(Permission::StaffHome, Permission::forRole('super_admin'));
        $this->assertNotContains(Permission::StaffHome, Permission::forRole('patient'));
        $this->assertNotContains(Permission::StaffHome, Permission::forRole('professional'));
    }

    public function test_admin_and_super_admin_see_the_staff_home(): void
    {
        foreach ([$this->makeAdmin(), $this->makeSuperAdmin()] as $user) {
            $this->actingAs($user)
                ->get('/admin')
                ->assertOk()
                ->assertInertia(fn ($page) => $page
                    ->component('Admin/Home')
                    ->has('appointments', 0)
                    ->has('surgeries', 0));
        }
    }

    public function test_portal_roles_are_sent_back_to_their_home(): void
    {
        $patient = $this->makePatient();
        $professional = $this->makeProfessional();

        $this->actingAs($patient->user)->get('/admin')->assertRedirect('/paciente');
        $this->actingAs($professional->user)->get('/admin')->assertRedirect('/profesional');
    }

    public function test_home_lists_the_rest_of_today_and_todays_surgeries(): void
    {
        Carbon::setTestNow('2026-10-14 12:00:00');

        $admin = $this->makeAdmin();
        $first = $this->makeProfessional();
        $second = $this->makeProfessional();
        $patient = $this->makePatient();

        $make = fn ($professional, string $start, string $end) => Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $patient->id,
            'starts_at' => $start,
            'ends_at' => $end,
        ]);

        $make($first, '2026-10-14 09:00:00', '2026-10-14 09:20:00'); // already started
        $later = $make($second, '2026-10-14 16:00:00', '2026-10-14 16:20:00');
        $sooner = $make($first, '2026-10-14 13:00:00', '2026-10-14 13:20:00');
        $make($first, '2026-10-15 09:00:00', '2026-10-15 09:20:00'); // tomorrow

        $today = Surgery::factory()->scheduled(Carbon::parse('2026-10-14 08:00:00'))->create([
            'patient_id' => $patient->id,
            'professional_id' => $first->id,
            'requested_by_user_id' => $admin->id,
            'starts_at' => '2026-10-14 08:00:00',
            'ends_at' => '2026-10-14 09:00:00',
        ]);
        Surgery::factory()->scheduled(Carbon::parse('2026-10-16 08:00:00'))->create([
            'patient_id' => $patient->id,
            'professional_id' => $first->id,
            'requested_by_user_id' => $admin->id,
            'starts_at' => '2026-10-16 08:00:00',
            'ends_at' => '2026-10-16 09:00:00',
        ]);

        $this->actingAs($admin)
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Home')
                ->has('appointments', 2)
                ->where('appointments.0.id', $sooner->id)
                ->where('appointments.1.id', $later->id)
                ->has('surgeries', 1)
                ->where('surgeries.0.id', $today->id));
    }

    public function test_home_lists_at_most_three_appointments_and_surgeries(): void
    {
        Carbon::setTestNow('2026-10-14 08:00:00');

        $admin = $this->makeAdmin();
        $patient = $this->makePatient();

        for ($hour = 10; $hour < 15; $hour++) {
            Surgery::factory()->scheduled(Carbon::parse(sprintf('2026-10-14 %02d:00:00', $hour)))->create([
                'patient_id' => $patient->id,
                'professional_id' => $this->makeProfessional()->id,
                'requested_by_user_id' => $admin->id,
                'starts_at' => sprintf('2026-10-14 %02d:00:00', $hour),
                'ends_at' => sprintf('2026-10-14 %02d:50:00', $hour),
            ]);
        }

        for ($hour = 10; $hour < 17; $hour++) {
            Appointment::factory()->create([
                'professional_id' => $this->makeProfessional()->id,
                'patient_id' => $patient->id,
                'starts_at' => sprintf('2026-10-14 %02d:00:00', $hour),
                'ends_at' => sprintf('2026-10-14 %02d:20:00', $hour),
            ]);
        }

        $this->actingAs($admin)
            ->get('/admin')
            ->assertInertia(fn ($page) => $page->has('appointments', 3)->has('surgeries', 3));
    }
}
