<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\HealthInsurance;
use App\Models\Patient;
use App\Models\Specialty;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d72: every listing is paginated on the server, 25 per page, and the pager keeps the search and filters.
 */
class PaginatedListingsTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    public function test_admin_patients_are_paginated_and_keep_the_search(): void
    {
        $admin = $this->makeAdmin();
        Patient::factory()->withoutUser()->count(27)->create(['name' => 'Paciente Paginado']);
        Patient::factory()->withoutUser()->create(['name' => 'Otra Persona']);

        $this->actingAs($admin)
            ->get('/admin/pacientes')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Patients')
                ->has('patients.data', 25)
                ->where('patients.total', 28)
                ->where('patients.last_page', 2));

        $this->actingAs($admin)
            ->get('/admin/pacientes?q=Paginado&page=2')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('patients.data', 2)
                ->where('patients.total', 27)
                ->where('patients.current_page', 2)
                ->where('patients.prev_page_url', fn (string $url) => str_contains($url, 'q=Paginado')));
    }

    public function test_professionals_are_paginated_for_staff_and_the_portal(): void
    {
        $admin = $this->makeAdmin();
        $patient = $this->makePatient();

        for ($i = 0; $i < 26; $i++) {
            $this->makeProfessional(['name' => 'Profesional '.$i]);
        }

        $this->actingAs($admin)
            ->get('/admin/profesionales')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Professionals')
                ->has('professionals.data', 25)
                ->where('professionals.total', 26)
                ->has('professionals.data.0.health_insurances'));

        $this->actingAs($patient->user)
            ->get('/paciente/profesionales?page=2')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Professionals/Index')
                ->has('professionals.data', 1)
                ->where('professionals.current_page', 2));
    }

    public function test_admins_and_settings_catalogs_are_paginated(): void
    {
        $super = $this->makeSuperAdmin();

        for ($i = 0; $i < 25; $i++) {
            $this->makeAdmin(['name' => 'Admin '.$i, 'email' => 'admin'.$i.'@example.com']);
        }

        $this->actingAs($super)
            ->get('/admin/administradores?page=2')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Admins')
                ->has('users.data', 1)
                ->where('users.total', 26));

        $specialties = Specialty::query()->count();
        Specialty::factory()->count(26 - $specialties)->create();
        HealthInsurance::factory()->count(26)->create();

        $this->actingAs($super)
            ->get('/admin/configuracion/especialidades')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Specialties')
                ->has('specialties.data', 25)
                ->where('specialties.total', 26));

        $this->actingAs($super)
            ->get('/admin/configuracion/obras-sociales?page=2')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/HealthInsurances')
                ->has('healthInsurances.data', HealthInsurance::query()->count() - 25));
    }

    public function test_my_patients_paginates_linked_patients(): void
    {
        $professional = $this->makeProfessional();
        $professional->patients()->sync(Patient::factory()->count(26)->create()->pluck('id'));

        $this->actingAs($professional->user)
            ->get('/profesional/mis-pacientes?page=2')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Professional/MyPatients')
                ->has('patients.data', 1)
                ->where('patients.total', 26));
    }

    public function test_patient_history_is_paginated_newest_first(): void
    {
        $patient = $this->makePatient();
        $professional = $this->makeProfessional();
        $specialtyId = (int) $professional->specialties()->value('specialties.id');

        for ($i = 1; $i <= 26; $i++) {
            $starts = now()->subDays($i)->setTime(10, 0);
            Appointment::factory()->create([
                'professional_id' => $professional->id,
                'patient_id' => $patient->id,
                'specialty_id' => $specialtyId,
                'starts_at' => $starts,
                'ends_at' => $starts->copy()->addMinutes(20),
            ]);
        }

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos?by=specialty&specialty_id='.$specialtyId)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/AppointmentSearch')
                ->has('appointments.data', 25)
                ->where('appointments.total', 26)
                ->where('appointments.data.0.starts_at', fn (string $value) => str_starts_with($value, now()->subDay()->toDateString())));
    }
}
