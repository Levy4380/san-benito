<?php

namespace Tests\Feature;

use App\Enums\SurgeryStatus;
use App\Models\Surgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d85: «Mis turnos» del paciente también muestra sus cirugías programadas (desde hoy), aparte de los turnos.
 */
class PatientAgendaSurgeriesTest extends TestCase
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

    public function test_my_appointments_lists_own_scheduled_surgeries_from_today(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 15:00:00'));
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();

        $future = $this->scheduled($patient->id, $professional->id, Carbon::parse('2026-12-10 09:00:00'));
        // Earlier today (already over): still on today's agenda.
        $today = $this->scheduled($patient->id, $professional->id, Carbon::parse('2026-12-07 08:00:00'));
        // Yesterday: lives in Buscador › Mis cirugías, not in the agenda.
        $this->scheduled($patient->id, $professional->id, Carbon::parse('2026-12-06 09:00:00'));
        // Another patient's surgery.
        $this->scheduled($other->id, $professional->id, Carbon::parse('2026-12-11 09:00:00'));
        // Not scheduled yet: no date, so no place in the agenda.
        Surgery::factory()->create([
            'patient_id' => $patient->id,
            'professional_id' => $professional->id,
            'status' => SurgeryStatus::ToSchedule,
            'starts_at' => null,
            'ends_at' => null,
        ]);

        $this->actingAs($patient->user)
            ->get('/paciente/mis-turnos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Appointments/Index')
                ->has('surgeries', 2)
                ->where('surgeries.0.id', $today->id)
                ->where('surgeries.1.id', $future->id)
                ->where('surgeries.1.starts_at', '2026-12-10 09:00:00')
                ->where('surgeries.1.professional.id', $professional->id));
    }

    public function test_my_appointments_without_surgeries_sends_an_empty_list(): void
    {
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->get('/paciente/mis-turnos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Appointments/Index')->has('surgeries', 0));
    }

    private function scheduled(int $patientId, int $professionalId, Carbon $starts): Surgery
    {
        return Surgery::factory()->create([
            'patient_id' => $patientId,
            'professional_id' => $professionalId,
            'status' => SurgeryStatus::Scheduled,
            'starts_at' => $starts,
            'ends_at' => $starts->copy()->addHours(2),
        ]);
    }
}
