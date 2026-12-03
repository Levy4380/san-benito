<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\Professional;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

class EditDayWindowsTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        Carbon::setTestNow(Carbon::parse('2026-10-13 10:00:00'));
    }

    public function test_professional_replaces_the_windows_of_a_day(): void
    {
        $professional = $this->makeProfessional();
        $this->window($professional, '2026-10-14 09:00:00', '2026-10-14 12:00:00');
        $this->window($professional, '2026-10-14 14:00:00', '2026-10-14 16:00:00');
        $otherDay = $this->window($professional, '2026-10-15 09:00:00', '2026-10-15 12:00:00');

        $this->actingAs($professional->user)
            ->from('/profesional/agenda?date=2026-10-14')
            ->put('/agenda/windows/day', [
                'date' => '2026-10-14',
                'ranges' => [['start' => '08:00', 'end' => '13:00']],
            ])
            ->assertRedirect('/profesional/agenda?date=2026-10-14')
            ->assertSessionHasNoErrors();

        $this->assertDatabaseCount('availability_windows', 2);
        $this->assertDatabaseHas('availability_windows', [
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-14 08:00:00',
            'ends_at' => '2026-10-14 13:00:00',
        ]);
        $this->assertModelExists($otherDay);
    }

    public function test_empty_ranges_clear_a_day_without_reservations(): void
    {
        $professional = $this->makeProfessional();
        $this->window($professional, '2026-10-14 09:00:00', '2026-10-14 12:00:00');

        $this->actingAs($professional->user)
            ->put('/agenda/windows/day', ['date' => '2026-10-14', 'ranges' => []])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseCount('availability_windows', 0);
    }

    public function test_rejects_a_change_that_leaves_a_reservation_outside_the_windows(): void
    {
        $professional = $this->makeProfessional();
        $this->window($professional, '2026-10-14 09:00:00', '2026-10-14 12:00:00');
        $this->appointment($professional, '2026-10-14 11:00:00');

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->put('/agenda/windows/day', [
                'date' => '2026-10-14',
                'ranges' => [['start' => '09:00', 'end' => '10:00']],
            ])
            ->assertSessionHasErrors('ranges');

        $this->assertStringContainsString('11:00–11:20', (string) session('errors')->get('ranges')[0]);
        $this->assertDatabaseHas('availability_windows', [
            'starts_at' => '2026-10-14 09:00:00',
            'ends_at' => '2026-10-14 12:00:00',
        ]);
        $this->assertDatabaseCount('availability_windows', 1);
    }

    public function test_keeps_reservations_that_still_fit(): void
    {
        $professional = $this->makeProfessional();
        $this->window($professional, '2026-10-14 09:00:00', '2026-10-14 12:00:00');
        $appointment = $this->appointment($professional, '2026-10-14 09:20:00');

        $this->actingAs($professional->user)
            ->put('/agenda/windows/day', [
                'date' => '2026-10-14',
                'ranges' => [['start' => '09:00', 'end' => '10:00'], ['start' => '15:00', 'end' => '17:00']],
            ])
            ->assertSessionHasNoErrors();

        $this->assertModelExists($appointment);
        $this->assertDatabaseCount('availability_windows', 2);
    }

    public function test_rejects_overlapping_ranges_and_past_days(): void
    {
        $professional = $this->makeProfessional();

        $this->actingAs($professional->user)
            ->put('/agenda/windows/day', [
                'date' => '2026-10-14',
                'ranges' => [['start' => '09:00', 'end' => '11:00'], ['start' => '10:00', 'end' => '12:00']],
            ])
            ->assertSessionHasErrors('ranges');

        $this->actingAs($professional->user)
            ->put('/agenda/windows/day', [
                'date' => '2026-10-12',
                'ranges' => [['start' => '09:00', 'end' => '11:00']],
            ])
            ->assertSessionHasErrors('date');

        $this->assertDatabaseCount('availability_windows', 0);
    }

    public function test_admin_edits_any_professional_and_others_cannot(): void
    {
        $professional = $this->makeProfessional();
        $other = $this->makeProfessional();
        $this->window($professional, '2026-10-14 09:00:00', '2026-10-14 12:00:00');
        $payload = ['date' => '2026-10-14', 'ranges' => [['start' => '10:00', 'end' => '11:00']]];

        $this->actingAs($other->user)
            ->put("/professionals/{$professional->id}/windows/day", $payload)
            ->assertForbidden();

        $this->actingAs($this->makePatient()->user)
            ->put('/agenda/windows/day', $payload)
            ->assertForbidden();

        $this->actingAs($this->makeAdmin())
            ->put("/professionals/{$professional->id}/windows/day", $payload)
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('availability_windows', [
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-14 10:00:00',
            'ends_at' => '2026-10-14 11:00:00',
        ]);
        $this->assertDatabaseCount('availability_windows', 1);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    private function window(Professional $professional, string $start, string $end): AvailabilityWindow
    {
        return AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => Carbon::parse($start),
            'ends_at' => Carbon::parse($end),
        ]);
    }

    private function appointment(Professional $professional, string $start): Appointment
    {
        $startsAt = Carbon::parse($start);

        return Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $this->makePatient()->id,
            'specialty_id' => $professional->specialties()->firstOrFail()->id,
            'starts_at' => $startsAt,
            'ends_at' => $startsAt->copy()->addMinutes(20),
        ]);
    }
}
