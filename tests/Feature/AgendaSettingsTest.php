<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\Professional;
use App\Services\AvailabilityService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d91: «Configurar agenda» (turno duration and the earliest slots per day a patient is offered). */
class AgendaSettingsTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 10:30:00'));
    }

    private function windowOnNinth(Professional $professional, string $from = '09:00', string $to = '11:00'): void
    {
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => "2026-10-09 {$from}:00",
            'ends_at' => "2026-10-09 {$to}:00",
        ]);
    }

    public function test_new_professionals_default_to_three_visible_slots_and_forty_minute_turnos(): void
    {
        $defaults = collect(Schema::getColumns('professionals'))->pluck('default', 'name');

        $this->assertSame('3', trim((string) $defaults['patient_visible_slots'], "'"));
        $this->assertSame('40', trim((string) $defaults['slot_duration_minutes'], "'"));
    }

    public function test_booking_horizon_defaults_to_sixty_days_and_is_configurable(): void
    {
        $defaults = collect(Schema::getColumns('professionals'))->pluck('default', 'name');
        $this->assertSame('60', trim((string) $defaults['booking_horizon_days'], "'"));

        $professional = $this->makeProfessional();
        $this->assertSame(60, $professional->fresh()->booking_horizon_days);

        $this->actingAs($professional->user)
            ->patch('/agenda/settings', ['slot_duration_minutes' => 30, 'patient_visible_slots' => 3, 'booking_horizon_days' => 90])
            ->assertSessionHasNoErrors();
        $this->assertSame(90, $professional->fresh()->booking_horizon_days);

        $this->actingAs($professional->user)
            ->patch('/agenda/settings', ['slot_duration_minutes' => 30, 'patient_visible_slots' => 3, 'booking_horizon_days' => 45])
            ->assertSessionHasErrors(['booking_horizon_days']);
        $this->assertSame(90, $professional->fresh()->booking_horizon_days);
    }

    public function test_slots_are_offered_only_within_the_booking_horizon(): void
    {
        $professional = $this->makeProfessional(professional: ['booking_horizon_days' => 30]);
        $availability = app(AvailabilityService::class);

        $this->assertSame('2026-11-06', $availability->bookingHorizonEnd($professional)->toDateString());

        foreach (['2026-11-02', '2026-12-02'] as $day) {
            AvailabilityWindow::factory()->create([
                'professional_id' => $professional->id,
                'starts_at' => "{$day} 09:00:00",
                'ends_at' => "{$day} 11:00:00",
            ]);
        }

        $days = $availability->upcomingDaysWithSlots($professional, 10);
        $this->assertSame(['2026-11-02'], $days->all());

        $far = $availability->offerableSlotsPerDay($professional, Carbon::parse('2026-12-02')->startOfDay(), Carbon::parse('2026-12-02')->endOfDay());
        $this->assertCount(0, $far);

        $professional->update(['booking_horizon_days' => 90]);
        $this->assertContains('2026-12-02', $availability->upcomingDaysWithSlots($professional->fresh(), 10)->all());
    }

    public function test_the_professional_saves_their_own_agenda_settings(): void
    {
        $professional = $this->makeProfessional();

        $this->actingAs($professional->user)
            ->from('/profesional/agenda?seccion=agenda')
            ->patch('/agenda/settings', ['slot_duration_minutes' => 30, 'patient_visible_slots' => 5])
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profesional/agenda?seccion=agenda');

        $professional->refresh();
        $this->assertSame(30, $professional->slot_duration_minutes);
        $this->assertSame(5, $professional->patient_visible_slots);

        $this->actingAs($professional->user)
            ->get('/profesional/agenda')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('professional.patient_visible_slots', 5));
    }

    public function test_agenda_settings_are_validated(): void
    {
        $professional = $this->makeProfessional();

        $this->actingAs($professional->user)
            ->patch('/agenda/settings', ['slot_duration_minutes' => 3, 'patient_visible_slots' => 0])
            ->assertSessionHasErrors(['slot_duration_minutes', 'patient_visible_slots']);

        $this->actingAs($professional->user)
            ->patch('/agenda/settings', ['slot_duration_minutes' => 20, 'patient_visible_slots' => 21])
            ->assertSessionHasErrors(['patient_visible_slots']);

        $this->actingAs($professional->user)
            ->patch('/agenda/settings', ['slot_duration_minutes' => 20])
            ->assertSessionHasErrors(['patient_visible_slots']);

        $this->assertSame(3, $professional->fresh()->patient_visible_slots);
    }

    public function test_slot_duration_only_accepts_the_preset_options_from_20_to_60_in_steps_of_5(): void
    {
        $professional = $this->makeProfessional();

        foreach ([0, 15, 19, 22, 61, 65, 120] as $invalid) {
            $this->actingAs($professional->user)
                ->patch('/agenda/settings', ['slot_duration_minutes' => $invalid, 'patient_visible_slots' => 3])
                ->assertSessionHasErrors(['slot_duration_minutes']);
        }

        foreach (range(20, 60, 5) as $valid) {
            $this->actingAs($professional->user)
                ->patch('/agenda/settings', ['slot_duration_minutes' => $valid, 'patient_visible_slots' => 3])
                ->assertSessionHasNoErrors();
            $this->assertSame($valid, $professional->fresh()->slot_duration_minutes);
        }
    }

    public function test_staff_saves_another_professionals_settings_and_others_cannot(): void
    {
        $professional = $this->makeProfessional();
        $payload = ['slot_duration_minutes' => 45, 'patient_visible_slots' => 2];

        $this->actingAs($this->makeAdmin())
            ->patch("/professionals/{$professional->id}/agenda/settings", $payload)
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertSame(45, $professional->fresh()->slot_duration_minutes);
        $this->assertSame(2, $professional->fresh()->patient_visible_slots);

        /* A rejected request is redirected (RejectedRequestHandler) and nothing is saved. */
        $other = $this->makeProfessional();
        $this->actingAs($other->user)
            ->patch("/professionals/{$professional->id}/agenda/settings", ['slot_duration_minutes' => 60, 'patient_visible_slots' => 1])
            ->assertRedirect();

        $this->actingAs($this->makePatient()->user)
            ->patch('/agenda/settings', $payload)
            ->assertRedirect();

        $this->assertSame(45, $professional->fresh()->slot_duration_minutes);
        $this->assertSame(2, $professional->fresh()->patient_visible_slots);
    }

    public function test_patients_are_offered_the_earliest_n_free_slots_of_each_day(): void
    {
        $professional = $this->makeProfessional(professional: ['patient_visible_slots' => 2]);
        $this->windowOnNinth($professional);
        Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $this->makePatient()->id,
            'specialty_id' => $professional->specialties()->first()->id,
            'starts_at' => '2026-10-09 09:20:00',
            'ends_at' => '2026-10-09 09:40:00',
        ]);

        $offered = app(AvailabilityService::class)->offerableSlotsPerDay(
            $professional,
            Carbon::parse('2026-10-09 00:00:00'),
            Carbon::parse('2026-10-09 23:59:59'),
        );

        /* 09:20 is taken, so the two earliest free ones are 09:00 and 09:40. */
        $this->assertSame(['2026-10-09 09:00:00', '2026-10-09 09:40:00'], $offered->pluck('starts_at')->all());

        $this->actingAs($this->makePatient()->user)
            ->getJson("/professionals/{$professional->id}/slot-options?date=2026-10-09")
            ->assertOk()
            ->assertJsonPath('offerMode', 'earliest-per-day')
            ->assertJsonCount(2, 'slots')
            ->assertJsonPath('slots.1.starts_at', '2026-10-09 09:40:00');
    }

    public function test_the_patient_books_any_offered_slot_but_not_beyond_the_offer(): void
    {
        $professional = $this->makeProfessional(professional: ['patient_visible_slots' => 2]);
        $this->windowOnNinth($professional);
        $patient = $this->makePatient();
        $specialtyId = $professional->specialties()->first()->id;

        $this->actingAs($patient->user)
            ->post("/professionals/{$professional->id}/appointments", ['starts_at' => '2026-10-09 09:40:00', 'specialty_id' => $specialtyId])
            ->assertSessionHasErrors(['starts_at' => 'El turno ya no está disponible']);

        $this->actingAs($patient->user)
            ->post("/professionals/{$professional->id}/appointments", ['starts_at' => '2026-10-09 09:20:00', 'specialty_id' => $specialtyId])
            ->assertSessionHasNoErrors()
            ->assertRedirectContains('/paciente/reserva/listo/');

        $this->assertDatabaseHas('appointments', [
            'professional_id' => $professional->id,
            'patient_id' => $patient->id,
            'starts_at' => '2026-10-09 09:20:00',
        ]);
    }

    public function test_the_wizard_lists_the_earliest_slots_of_each_day(): void
    {
        $professional = $this->makeProfessional(professional: ['patient_visible_slots' => 2]);
        $this->windowOnNinth($professional);
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-12 14:00:00',
            'ends_at' => '2026-10-12 15:00:00',
        ]);

        $this->actingAs($this->makePatient()->user)
            ->get('/paciente/reserva?'.http_build_query([
                'coverage' => 'particular',
                'specialty_id' => $professional->specialties()->first()->id,
                'professional_id' => $professional->id,
            ]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/Book')
                ->has('slots', 4)
                ->where('slots.0.starts_at', '2026-10-09 09:00:00')
                ->where('slots.1.starts_at', '2026-10-09 09:20:00')
                ->where('slots.2.starts_at', '2026-10-12 14:00:00')
                ->where('slots.3.starts_at', '2026-10-12 14:20:00'));
    }
}
