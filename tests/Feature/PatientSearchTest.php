<?php

namespace Tests\Feature;

use App\Enums\Permission;
use App\Enums\SurgeryStatus;
use App\Models\Appointment;
use App\Models\Professional;
use App\Models\Surgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d83: Buscador del paciente (Mis turnos y Mis cirugías) por Doctor, Fecha o Especialidad.
 */
class PatientSearchTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    public function test_routes_and_permission_matrix(): void
    {
        $this->assertSame('/paciente/buscar/mis-turnos', route('patient.search.my-appointments', absolute: false));
        $this->assertSame('/paciente/buscar/mis-cirugias', route('patient.search.my-surgeries', absolute: false));

        $this->assertContains(Permission::OwnPatientSurgeriesView, Permission::forRole('patient'));
        $this->assertNotContains(Permission::OwnPatientSurgeriesView, Permission::forRole('professional'));
        $this->assertNotContains(Permission::OwnPatientSurgeriesView, Permission::forRole('admin'));
    }

    public function test_start_step_shows_no_results_until_a_criterion_is_chosen(): void
    {
        $patient = $this->makePatient();
        $professional = $this->makeProfessional();
        $this->appointmentFor($patient->id, $professional->id, now()->subDays(3)->setTime(10, 0));

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/AppointmentSearch')
                ->where('by', null)
                ->has('appointments.data', 0)
                ->has('professionals', 1)
                ->where('professionals.0.id', $professional->id));

        // «Paciente» is not a criterion for the patient.
        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos?by=patient&patient_id='.$patient->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('by', null)->has('appointments.data', 0));
    }

    public function test_appointments_by_doctor_date_or_specialty_only_list_own_past_and_future(): void
    {
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();
        $specialtyId = (int) $professional->specialties()->value('specialties.id');
        $past = now()->subDays(3)->setTime(10, 0);
        $future = now()->addDays(3)->setTime(10, 0);

        $this->appointmentFor($patient->id, $professional->id, $past);
        $this->appointmentFor($patient->id, $professional->id, $future);
        $this->appointmentFor($other->id, $professional->id, $past->copy()->addHour());

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos?by=professional&professional_id='.$professional->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('by', 'professional')
                ->has('appointments.data', 2)
                ->where('appointments.data.0.starts_at', $future->format('Y-m-d H:i:s')));

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos?by=specialty&specialty_id='.$specialtyId)
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('by', 'specialty')->has('appointments.data', 2));

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos?by=date&date='.$past->toDateString())
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('by', 'date')->has('appointments.data', 1));

        // A forged patient_id never widens the search.
        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos?by=date&date='.$past->toDateString().'&patient_id='.$other->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('appointments.data', 1)
                ->where('appointments.data.0.patient_id', $patient->id));
    }

    public function test_surgeries_by_doctor_date_or_specialty_only_list_own(): void
    {
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();
        $specialtyId = (int) $professional->specialties()->value('specialties.id');
        $starts = now()->addDays(5)->setTime(9, 0);

        Surgery::factory()->create([
            'patient_id' => $patient->id,
            'professional_id' => $professional->id,
            'status' => SurgeryStatus::Scheduled,
            'starts_at' => $starts,
            'ends_at' => $starts->copy()->addHours(2),
        ]);
        Surgery::factory()->create(['patient_id' => $patient->id, 'professional_id' => $professional->id]);
        Surgery::factory()->create(['patient_id' => $other->id, 'professional_id' => $professional->id]);

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-cirugias')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/SurgerySearch')
                ->where('by', null)
                ->has('surgeries.data', 0)
                ->has('professionals', 1)
                ->has('specialties'));

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-cirugias?by=professional&professional_id='.$professional->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('by', 'professional')->has('surgeries.data', 2));

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-cirugias?by=specialty&specialty_id='.$specialtyId)
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('by', 'specialty')->has('surgeries.data', 2));

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-cirugias?by=date&date='.$starts->toDateString())
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('by', 'date')
                ->has('surgeries.data', 1)
                ->where('surgeries.data.0.patient_id', $patient->id));
    }

    public function test_upcoming_lists_only_own_appointments_that_have_not_started_nearest_first(): void
    {
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();
        $soon = now()->addDays(1)->setTime(10, 0);
        $later = now()->addDays(6)->setTime(10, 0);

        $this->appointmentFor($patient->id, $professional->id, now()->subDays(2)->setTime(10, 0));
        $this->appointmentFor($patient->id, $professional->id, $later);
        $this->appointmentFor($patient->id, $professional->id, $soon);
        $this->appointmentFor($other->id, $professional->id, $soon->copy()->addHour());

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-turnos?by=upcoming')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('by', 'upcoming')
                ->has('appointments.data', 2)
                ->where('appointments.data.0.starts_at', $soon->format('Y-m-d H:i:s'))
                ->where('appointments.data.1.starts_at', $later->format('Y-m-d H:i:s')));
    }

    public function test_upcoming_surgeries_skip_past_and_undated_ones(): void
    {
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();
        $future = now()->addDays(4)->setTime(9, 0);
        $past = now()->subDays(4)->setTime(9, 0);

        foreach ([$future, $past] as $starts) {
            Surgery::factory()->create([
                'patient_id' => $patient->id,
                'professional_id' => $professional->id,
                'status' => SurgeryStatus::Scheduled,
                'starts_at' => $starts,
                'ends_at' => $starts->copy()->addHours(2),
            ]);
        }
        Surgery::factory()->create(['patient_id' => $patient->id, 'professional_id' => $professional->id]);
        Surgery::factory()->create([
            'patient_id' => $other->id,
            'professional_id' => $professional->id,
            'status' => SurgeryStatus::Scheduled,
            'starts_at' => $future,
            'ends_at' => $future->copy()->addHours(2),
        ]);

        $this->actingAs($patient->user)
            ->get('/paciente/buscar/mis-cirugias?by=upcoming')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('by', 'upcoming')
                ->has('surgeries.data', 1)
                ->where('surgeries.data.0.patient_id', $patient->id)
                ->where('surgeries.data.0.starts_at', fn ($value) => Carbon::parse($value)->eq($future)));
    }

    public function test_other_roles_cannot_open_the_patient_buscador(): void
    {
        $professional = $this->makeProfessional();

        $this->actingAs($professional->user)->get('/paciente/buscar/mis-cirugias')->assertRedirect('/profesional');
        $this->actingAs($this->makeAdmin())->get('/paciente/buscar/mis-turnos')->assertRedirect('/admin');
    }

    public function test_old_history_url_redirects_to_the_buscador(): void
    {
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->get('/paciente/mis-turnos/historial')
            ->assertRedirect(route('patient.search.my-appointments'));
    }

    private function appointmentFor(int $patientId, int $professionalId, Carbon $starts): Appointment
    {
        $specialtyId = (int) Professional::query()->findOrFail($professionalId)->specialties()->value('specialties.id');

        return Appointment::factory()->create([
            'patient_id' => $patientId,
            'professional_id' => $professionalId,
            'specialty_id' => $specialtyId,
            'starts_at' => $starts,
            'ends_at' => $starts->copy()->addMinutes(20),
        ]);
    }
}
