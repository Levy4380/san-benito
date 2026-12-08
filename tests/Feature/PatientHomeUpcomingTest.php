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
 * d101: la home del paciente lista sus próximos 5 turnos futuros, sin límite de semana.
 */
class PatientHomeUpcomingTest extends TestCase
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

    private function appointment(int $patientId, int $professionalId, string $startsAt): Appointment
    {
        $start = Carbon::parse($startsAt);

        return Appointment::factory()->create([
            'patient_id' => $patientId,
            'professional_id' => $professionalId,
            'starts_at' => $start,
            'ends_at' => $start->copy()->addMinutes(30),
        ]);
    }

    public function test_home_lists_the_next_five_future_appointments_in_order(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 15:00:00'));
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();

        $dates = ['2026-12-30 10:00:00', '2026-12-08 09:00:00', '2027-01-15 09:00:00', '2026-12-09 09:00:00', '2026-12-20 09:00:00', '2027-02-01 09:00:00', '2026-12-10 09:00:00'];
        $created = [];
        foreach ($dates as $date) {
            $created[$date] = $this->appointment($patient->id, $professional->id, $date);
        }
        // Pasado y de otro paciente: no aparecen.
        $this->appointment($patient->id, $professional->id, '2026-12-01 09:00:00');
        $this->appointment($other->id, $professional->id, '2026-12-08 10:00:00');

        $this->actingAs($patient->user)
            ->get('/paciente')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/Home')
                ->has('upcoming', 5)
                ->where('upcoming.0.id', $created['2026-12-08 09:00:00']->id)
                ->where('upcoming.1.id', $created['2026-12-09 09:00:00']->id)
                ->where('upcoming.2.id', $created['2026-12-10 09:00:00']->id)
                ->where('upcoming.3.id', $created['2026-12-20 09:00:00']->id)
                ->where('upcoming.4.id', $created['2026-12-30 10:00:00']->id));
    }

    public function test_home_also_sends_own_scheduled_surgeries_not_yet_over(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 15:00:00'));
        $patient = $this->makePatient();
        $other = $this->makePatient();
        $professional = $this->makeProfessional();

        $future = $this->surgery($patient->id, $professional->id, '2026-12-10 09:00:00', SurgeryStatus::Scheduled);
        $this->surgery($patient->id, $professional->id, '2026-12-05 09:00:00', SurgeryStatus::Scheduled);
        $this->surgery($other->id, $professional->id, '2026-12-11 09:00:00', SurgeryStatus::Scheduled);
        $this->surgery($patient->id, $professional->id, null, SurgeryStatus::ToSchedule);

        $this->actingAs($patient->user)
            ->get('/paciente')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/Home')
                ->has('surgeries', 1)
                ->where('surgeries.0.id', $future->id));
    }

    private function surgery(int $patientId, int $professionalId, ?string $startsAt, SurgeryStatus $status): Surgery
    {
        $start = $startsAt ? Carbon::parse($startsAt) : null;

        return Surgery::factory()->create([
            'patient_id' => $patientId,
            'professional_id' => $professionalId,
            'status' => $status,
            'starts_at' => $start,
            'ends_at' => $start?->copy()->addHours(2),
        ]);
    }
}
