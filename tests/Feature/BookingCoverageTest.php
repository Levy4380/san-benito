<?php

namespace Tests\Feature;

use App\Models\AvailabilityWindow;
use App\Models\HealthInsurance;
use App\Models\Professional;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d40: coverage is chosen at booking, validated against the professional and saved on the appointment. */
class BookingCoverageTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    private HealthInsurance $osde;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 10:30:00'));
        $this->osde = HealthInsurance::factory()->create(['name' => 'OSDE']);
    }

    private function professionalWithWindow(bool $acceptsOsde): Professional
    {
        $professional = $this->makeProfessional(['name' => 'Dra. Ruiz']);
        if ($acceptsOsde) {
            $professional->insurance()->associate($this->osde->id)->save();
        }
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 09:00:00',
            'ends_at' => '2026-10-09 10:00:00',
        ]);

        return $professional;
    }

    /** @return array<string, mixed> */
    private function payload(Professional $professional, array $extra = []): array
    {
        return [
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 09:00:00',
            'specialty_id' => $professional->specialties()->first()->id,
            ...$extra,
        ];
    }

    public function test_patient_books_with_their_obra_when_the_professional_accepts_it(): void
    {
        $professional = $this->professionalWithWindow(true);
        $patient = $this->makePatient();
        $patient->insurance()->associate($this->osde->id)->save();

        $this->actingAs($patient->user)
            ->post('/appointments', $this->payload($professional, ['coverage' => 'health_insurance']))
            ->assertRedirectContains('/paciente/reserva/listo/');

        $this->assertDatabaseHas('appointments', ['patient_id' => $patient->id, 'health_insurance_id' => $this->osde->id]);
    }

    public function test_obra_not_accepted_by_the_professional_is_rejected(): void
    {
        $professional = $this->professionalWithWindow(false);
        $patient = $this->makePatient();
        $patient->insurance()->associate($this->osde->id)->save();

        $this->actingAs($patient->user)
            ->post('/appointments', $this->payload($professional, ['coverage' => 'health_insurance']))
            ->assertSessionHasErrors(['coverage' => 'Dra. Ruiz no atiende OSDE. Elegí Particular u otro profesional.']);

        $this->assertDatabaseCount('appointments', 0);
    }

    public function test_obra_without_one_on_file_is_rejected(): void
    {
        $professional = $this->professionalWithWindow(true);

        $this->actingAs($this->makePatient()->user)
            ->post('/appointments', $this->payload($professional, ['coverage' => 'health_insurance']))
            ->assertSessionHasErrors(['coverage' => 'No tenés obra social cargada. Elegí Particular.']);
    }

    public function test_particular_is_the_default_and_always_allowed(): void
    {
        $professional = $this->professionalWithWindow(false);
        $patient = $this->makePatient();
        $patient->insurance()->associate($this->osde->id)->save();

        $this->actingAs($patient->user)
            ->post('/appointments', $this->payload($professional))
            ->assertRedirectContains('/paciente/reserva/listo/');

        $this->assertDatabaseHas('appointments', ['patient_id' => $patient->id, 'health_insurance_id' => null]);
    }

    public function test_staff_coverage_uses_the_picked_patients_obra(): void
    {
        $professional = $this->professionalWithWindow(false);
        $patient = $this->makePatient();
        $patient->insurance()->associate($this->osde->id)->save();

        $this->actingAs($this->makeAdmin())
            ->post('/appointments', $this->payload($professional, ['patient_id' => $patient->id, 'coverage' => 'health_insurance']))
            ->assertSessionHasErrors('coverage');

        $professional->insurance()->associate($this->osde->id)->save();

        $this->actingAs($this->makeAdmin())
            ->post('/appointments', $this->payload($professional, ['patient_id' => $patient->id, 'coverage' => 'health_insurance']))
            ->assertRedirect();

        $this->assertDatabaseHas('appointments', ['patient_id' => $patient->id, 'health_insurance_id' => $this->osde->id]);
    }

    public function test_payloads_expose_coverage_for_the_confirm_step(): void
    {
        $professional = $this->professionalWithWindow(true);
        $patient = $this->makePatient(['name' => 'Ana Obra'], ['name' => 'Ana Obra']);
        $patient->insurance()->associate($this->osde->id)->save();

        $this->actingAs($this->makeAdmin())
            ->getJson('/patients/search?q=Ana Obra')
            ->assertJsonPath('patients.0.health_insurance.name', 'OSDE');

        $this->actingAs($this->makeAdmin())
            ->getJson("/professionals/{$professional->id}/slot-options")
            ->assertJsonPath('professional.healthInsuranceIds', [$this->osde->id]);

        $this->actingAs($patient->user)
            ->get("/paciente/profesionales/{$professional->id}/horarios")
            ->assertInertia(fn ($page) => $page
                ->where('myHealthInsurance.name', 'OSDE')
                ->where('acceptedHealthInsuranceIds', [$this->osde->id]));
    }

    public function test_appointment_payload_carries_its_coverage(): void
    {
        $professional = $this->professionalWithWindow(true);
        $patient = $this->makePatient();
        $patient->insurance()->associate($this->osde->id)->save();

        $this->actingAs($patient->user)->post('/appointments', $this->payload($professional, ['coverage' => 'health_insurance']));

        $this->actingAs($professional->user)
            ->get('/profesional/agenda?date=2026-10-09')
            ->assertInertia(fn ($page) => $page->where('appointments.0.health_insurance.name', 'OSDE'));
    }
}
