<?php

namespace Tests\Feature;

use App\Enums\SurgeryStatus;
use App\Models\Appointment;
use App\Models\Surgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d106: «Próximos» — turnos y cirugías futuros del paciente, juntos y sin filtros.
 */
class PatientUpcomingTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        Carbon::setTestNow(Carbon::parse('2026-12-09 12:00:00'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_patient_sees_only_own_future_appointments_and_scheduled_surgeries(): void
    {
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();

        $future = $this->appointment($patient->id, $professional->id, '2026-12-10 09:00:00');
        $this->appointment($patient->id, $professional->id, '2026-12-08 09:00:00');
        $this->appointment($patient->id, $professional->id, '2026-12-09 08:00:00');
        $this->appointment($other->id, $professional->id, '2026-12-11 09:00:00');

        $surgery = $this->surgery($patient->id, $professional->id, '2026-12-12 08:00:00');
        $this->surgery($patient->id, $professional->id, '2026-12-09 07:00:00');
        $this->surgery($other->id, $professional->id, '2026-12-13 08:00:00');
        Surgery::factory()->create([
            'patient_id' => $patient->id,
            'professional_id' => $professional->id,
            'status' => SurgeryStatus::ToSchedule,
            'starts_at' => null,
            'ends_at' => null,
        ]);

        $this->actingAs($patient->user)
            ->get('/paciente/proximos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/Upcoming')
                ->has('appointments', 1)
                ->where('appointments.0.id', $future->id)
                ->has('surgeries', 1)
                ->where('surgeries.0.id', $surgery->id)
                ->where('patient', null));
    }

    public function test_admin_sees_the_upcoming_of_a_patient(): void
    {
        $patient = $this->makePatient();
        $professional = $this->makeProfessional();
        $this->appointment($patient->id, $professional->id, '2026-12-10 09:00:00');
        $this->surgery($patient->id, $professional->id, '2026-12-12 08:00:00');

        $this->actingAs($this->makeAdmin())
            ->get('/patients/'.$patient->id.'/proximos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/Upcoming')
                ->has('appointments', 1)
                ->has('surgeries', 1)
                ->where('patient.id', $patient->id));
    }

    public function test_professional_and_other_patients_cannot_open_it(): void
    {
        $patient = $this->makePatient();
        $professional = $this->makeProfessional();

        // Rejected by permission → redirect (RejectedRequestHandler), never a 403.
        $this->actingAs($professional->user)->get('/paciente/proximos')->assertRedirect();
        $this->actingAs($professional->user)->get('/patients/'.$patient->id.'/proximos')->assertRedirect();
        $this->actingAs($this->makePatient()->user)->get('/patients/'.$patient->id.'/proximos')->assertRedirect();
    }

    private function appointment(int $patientId, int $professionalId, string $starts): Appointment
    {
        return Appointment::factory()->create([
            'patient_id' => $patientId,
            'professional_id' => $professionalId,
            'starts_at' => $starts,
            'ends_at' => Carbon::parse($starts)->addMinutes(20),
        ]);
    }

    private function surgery(int $patientId, int $professionalId, string $starts): Surgery
    {
        return Surgery::factory()->create([
            'patient_id' => $patientId,
            'professional_id' => $professionalId,
            'status' => SurgeryStatus::Scheduled,
            'starts_at' => $starts,
            'ends_at' => Carbon::parse($starts)->addHours(2),
        ]);
    }
}
