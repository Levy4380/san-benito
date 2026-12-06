<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\HealthInsurance;
use App\Models\Professional;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d77: start (Volver a atenderte), Confirmar step and «Listo» (+ .ics) of the patient's booking. */
class BookingFlowTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 10:30:00'));
    }

    private function professionalWithWindow(): Professional
    {
        $professional = $this->makeProfessional();
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 09:00:00',
            'ends_at' => '2026-10-09 10:00:00',
        ]);

        return $professional;
    }

    private function wizardUrl(Professional $professional, string $startsAt): string
    {
        return '/paciente/reserva?'.http_build_query([
            'coverage' => 'particular',
            'specialty_id' => $professional->specialties()->first()->id,
            'professional_id' => $professional->id,
            'starts_at' => $startsAt,
        ]);
    }

    public function test_confirm_step_opens_only_for_the_offered_slot_of_that_day(): void
    {
        $professional = $this->professionalWithWindow();
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->get($this->wizardUrl($professional, '2026-10-09 09:00:00'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/Book')
                ->where('confirm.starts_at', '2026-10-09 09:00:00')
                ->where('filters.starts_at', '2026-10-09 09:00:00'));

        // d39: 09:20 is not the patient's offer while 09:00 is free; neither is a malformed value.
        foreach (['2026-10-09 09:20:00', 'mañana'] as $startsAt) {
            $this->actingAs($patient->user)
                ->get($this->wizardUrl($professional, $startsAt))
                ->assertOk()
                ->assertInertia(fn ($page) => $page->where('confirm', null)->where('filters.starts_at', null));
        }
    }

    public function test_professional_step_carries_the_next_free_slot(): void
    {
        $professional = $this->professionalWithWindow();
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->get('/paciente/reserva?coverage=particular&specialty_id='.$professional->specialties()->first()->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('professionals.0.next_starts_at', '2026-10-09 09:00:00'));
    }

    public function test_patient_booking_lands_on_the_done_page_with_the_saved_reservation(): void
    {
        $professional = $this->professionalWithWindow();
        $patient = $this->makePatient();

        $response = $this->actingAs($patient->user)->post('/appointments', [
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 09:00:00',
            'specialty_id' => $professional->specialties()->first()->id,
        ]);

        $appointment = Appointment::query()->where('patient_id', $patient->id)->firstOrFail();
        $response->assertRedirect(route('patient.book.done', $appointment));

        $this->actingAs($patient->user)
            ->get(route('patient.book.done', $appointment))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patient/BookDone')
                ->where('appointment.id', $appointment->id)
                ->where('appointment.starts_at', '2026-10-09 09:00:00')
                ->has('appointment.professional')
                ->has('appointment.specialty'));
    }

    public function test_done_page_and_calendar_file_are_only_for_the_owner(): void
    {
        $professional = $this->professionalWithWindow();
        $owner = $this->makePatient();
        $appointment = Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $owner->id,
            'specialty_id' => $professional->specialties()->first()->id,
            'starts_at' => '2026-10-09 09:00:00',
            'ends_at' => '2026-10-09 09:20:00',
        ]);
        $other = $this->makePatient();

        $this->actingAs($other->user)->get(route('patient.book.done', $appointment))->assertNotFound();
        $this->actingAs($other->user)->get(route('patient.my-appointments.calendar', $appointment))->assertNotFound();

        $this->actingAs($owner->user)
            ->get(route('patient.my-appointments.calendar', $appointment))
            ->assertOk()
            ->assertHeader('Content-Type', 'text/calendar; charset=utf-8')
            ->assertSee('DTSTART:20261009T090000', false)
            ->assertSee('DTEND:20261009T092000', false)
            ->assertSee('BEGIN:VEVENT', false);
    }

    public function test_home_offers_to_book_again_with_the_last_professional(): void
    {
        $professional = $this->professionalWithWindow();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);
        $patient = $this->makePatient();
        $patient->healthInsurances()->attach($osde->id);
        $specialty = $professional->specialties()->first();

        $this->actingAs($patient->user)
            ->get('/paciente')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('last_visit', null));

        Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $patient->id,
            'specialty_id' => $specialty->id,
            'health_insurance_id' => $osde->id,
            'starts_at' => '2026-09-01 09:00:00',
            'ends_at' => '2026-09-01 09:20:00',
        ]);

        $this->actingAs($patient->user)
            ->get('/paciente')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('last_visit.professional_id', $professional->id)
                ->where('last_visit.specialty_id', $specialty->id)
                ->where('last_visit.coverage', 'health_insurance')
                ->where('last_visit.coverage_name', 'OSDE'));
    }
}
