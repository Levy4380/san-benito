<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Surgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** Inicio del profesional: agenda semanal con todos sus turnos y cirugías programadas (lunes a domingo). */
class ProfessionalHomeWeekTest extends TestCase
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

    public function test_home_sends_the_whole_week_of_appointments_and_own_surgeries(): void
    {
        Carbon::setTestNow('2026-10-14 12:00:00'); // miércoles

        $professional = $this->makeProfessional();
        $other = $this->makeProfessional();
        $patient = $this->makePatient();

        foreach (['2026-10-12 09:00:00', '2026-10-14 09:00:00', '2026-10-16 15:00:00', '2026-10-19 09:00:00'] as $startsAt) {
            Appointment::factory()->create([
                'professional_id' => $professional->id,
                'patient_id' => $patient->id,
                'starts_at' => $startsAt,
                'ends_at' => Carbon::parse($startsAt)->addMinutes(20)->toDateTimeString(),
            ]);
        }
        Appointment::factory()->create([
            'professional_id' => $other->id,
            'patient_id' => $patient->id,
            'starts_at' => '2026-10-15 09:00:00',
            'ends_at' => '2026-10-15 09:20:00',
        ]);

        $own = Surgery::factory()->scheduled(Carbon::parse('2026-10-15 08:00:00'))->create([
            'patient_id' => $patient->id,
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-15 08:00:00',
            'ends_at' => '2026-10-15 09:00:00',
        ]);
        Surgery::factory()->scheduled(Carbon::parse('2026-10-15 10:00:00'))->create([
            'patient_id' => $patient->id,
            'professional_id' => $other->id,
            'starts_at' => '2026-10-15 10:00:00',
            'ends_at' => '2026-10-15 11:00:00',
        ]);

        $this->actingAs($professional->user)
            ->get('/profesional')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Professional/Home')
                ->has('appointments', 3)
                ->has('surgeries', 1)
                ->where('surgeries.0.id', $own->id));
    }
}
