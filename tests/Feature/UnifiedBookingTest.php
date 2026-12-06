<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\Professional;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** POST /appointments, GET slot-options and GET patients/search: one contract for every role (d42, d45). */
class UnifiedBookingTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 10:30:00'));
    }

    private function windowFor(Professional $professional, string $from = '2026-10-09 09:00:00', string $to = '2026-10-09 10:00:00'): void
    {
        AvailabilityWindow::factory()->create(['professional_id' => $professional->id, 'starts_at' => $from, 'ends_at' => $to]);
    }

    public function test_patient_books_through_the_single_endpoint(): void
    {
        $professional = $this->makeProfessional();
        $this->windowFor($professional);
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->post('/appointments', [
                'professional_id' => $professional->id,
                'starts_at' => '2026-10-09 09:00:00',
                'specialty_id' => $professional->specialties()->first()->id,
            ])
            ->assertRedirectContains('/paciente/reserva/listo/');

        $this->assertDatabaseHas('appointments', ['patient_id' => $patient->id, 'professional_id' => $professional->id]);
    }

    public function test_patient_cannot_book_for_someone_else(): void
    {
        $professional = $this->makeProfessional();
        $this->windowFor($professional);
        $other = $this->makePatient();

        $this->actingAs($this->makePatient()->user)
            ->post('/appointments', [
                'professional_id' => $professional->id,
                'starts_at' => '2026-10-09 09:00:00',
                'specialty_id' => $professional->specialties()->first()->id,
                'patient_id' => $other->id,
            ])
            ->assertRedirect('/paciente');

        $this->assertSame(0, Appointment::count());
    }

    public function test_professional_assigns_on_own_agenda_without_sending_professional_id(): void
    {
        $professional = $this->makeProfessional();
        $this->windowFor($professional);
        $patient = $this->makePatient();
        $professional->patients()->syncWithoutDetaching([$patient->id]);

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/appointments', [
                'starts_at' => '2026-10-09 09:00:00',
                'specialty_id' => $professional->specialties()->first()->id,
                'patient_id' => $patient->id,
            ])
            ->assertRedirect('/profesional/agenda');

        $this->assertDatabaseHas('appointments', ['patient_id' => $patient->id, 'professional_id' => $professional->id]);
    }

    public function test_professional_can_overbook_a_linked_patient_outside_windows(): void
    {
        $professional = $this->makeProfessional();
        $this->windowFor($professional);
        $patient = $this->makePatient();
        $professional->patients()->syncWithoutDetaching([$patient->id]);

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/appointments', [
                'starts_at' => '2026-10-09 11:00:00',
                'specialty_id' => $professional->specialties()->first()->id,
                'patient_id' => $patient->id,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profesional/agenda');

        $this->assertDatabaseHas('appointments', [
            'patient_id' => $patient->id,
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 11:00:00',
        ]);
        $this->assertDatabaseHas('availability_windows', [
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 11:00:00',
            'ends_at' => '2026-10-09 11:20:00',
        ]);
    }

    public function test_professional_cannot_overbook_an_unlinked_patient(): void
    {
        $professional = $this->makeProfessional();
        $patient = $this->makePatient();

        $this->actingAs($professional->user)
            ->post('/appointments', [
                'starts_at' => '2026-10-09 11:00:00',
                'specialty_id' => $professional->specialties()->first()->id,
                'patient_id' => $patient->id,
            ])
            ->assertSessionHasErrors('patient_id');

        $this->assertDatabaseCount('appointments', 0);
        $this->assertDatabaseCount('availability_windows', 0);
    }

    public function test_staff_must_pick_a_patient(): void
    {
        $professional = $this->makeProfessional();
        $this->windowFor($professional);

        $this->actingAs($this->makeAdmin())
            ->post('/appointments', [
                'professional_id' => $professional->id,
                'starts_at' => '2026-10-09 09:00:00',
                'specialty_id' => $professional->specialties()->first()->id,
            ])
            ->assertSessionHasErrors('patient_id');
    }

    public function test_staff_can_overbook_outside_windows(): void
    {
        $professional = $this->makeProfessional();
        $patient = $this->makePatient();

        $this->actingAs($this->makeAdmin())
            ->post('/appointments', [
                'professional_id' => $professional->id,
                'starts_at' => '2026-10-09 11:00:00',
                'specialty_id' => $professional->specialties()->first()->id,
                'patient_id' => $patient->id,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('appointments', ['patient_id' => $patient->id, 'professional_id' => $professional->id]);
    }

    public function test_slot_options_offer_every_slot_to_staff(): void
    {
        $professional = $this->makeProfessional(professional: ['slot_duration_minutes' => 30]);
        $this->windowFor($professional);

        $this->actingAs($this->makeAdmin())
            ->getJson("/professionals/{$professional->id}/slot-options")
            ->assertOk()
            ->assertJsonPath('date', '2026-10-09')
            ->assertJsonPath('offerMode', 'all')
            ->assertJsonPath('canOverbook', true)
            ->assertJsonCount(2, 'slots')
            ->assertJsonCount(1, 'timeline.windows')
            ->assertJsonPath('professional.id', $professional->id);
    }

    public function test_slot_options_offer_the_earliest_slots_per_day_to_patients(): void
    {
        /* d91: with one visible slot per day the patient only gets the first free one. */
        $professional = $this->makeProfessional(professional: ['slot_duration_minutes' => 30, 'patient_visible_slots' => 1]);
        $this->windowFor($professional);

        $this->actingAs($this->makePatient()->user)
            ->getJson("/professionals/{$professional->id}/slot-options?date=2026-10-09")
            ->assertOk()
            ->assertJsonPath('offerMode', 'earliest-per-day')
            ->assertJsonPath('canOverbook', false)
            ->assertJsonPath('timeline', null)
            ->assertJsonCount(1, 'slots')
            ->assertJsonPath('tones.2026-10-09', 'has');
    }

    public function test_professional_gets_full_options_only_for_own_agenda(): void
    {
        $professional = $this->makeProfessional();
        $other = $this->makeProfessional();
        $this->windowFor($professional);

        $this->actingAs($professional->user)
            ->getJson("/professionals/{$professional->id}/slot-options")
            ->assertOk()
            ->assertJsonPath('offerMode', 'all')
            ->assertJsonPath('canOverbook', true);

        $this->actingAs($professional->user)
            ->getJson("/professionals/{$other->id}/slot-options")
            ->assertForbidden();
    }

    public function test_patient_search_scopes_by_viewer(): void
    {
        $professional = $this->makeProfessional();
        $linked = $this->makePatient(['name' => 'Ana Linked'], ['name' => 'Ana Linked']);
        $this->makePatient(['name' => 'Ana Other'], ['name' => 'Ana Other']);
        $professional->patients()->syncWithoutDetaching([$linked->id]);

        $this->actingAs($professional->user)
            ->getJson('/patients/search?q=Ana')
            ->assertOk()
            ->assertJsonCount(1, 'patients')
            ->assertJsonPath('patients.0.id', $linked->id);

        $this->actingAs($this->makeAdmin())
            ->getJson('/patients/search?q=Ana')
            ->assertOk()
            ->assertJsonCount(2, 'patients');

        $this->actingAs($this->makePatient()->user)
            ->getJson('/patients/search?q=Ana')
            ->assertForbidden();
    }
}
