<?php

namespace Tests\Feature;

use App\Models\AvailabilityWindow;
use App\Models\Professional;
use App\Models\Surgery;
use App\Services\AvailabilityService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d61: the professional's surgeries and reservations never overlap. d62: week agenda + staff agenda page.
 */
class AgendaWeekAndSurgeryClashTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 08:00:00'));
    }

    public function test_a_scheduled_surgery_removes_the_professionals_slots(): void
    {
        $professional = $this->professionalWithWindow();
        $this->surgeryFor($professional, '2026-10-08 09:20:00', '2026-10-08 10:00:00');

        $slots = app(AvailabilityService::class)
            ->calculateSlots($professional, Carbon::parse('2026-10-08 00:00:00'), Carbon::parse('2026-10-08 23:59:59'))
            ->pluck('starts_at')
            ->all();

        $this->assertSame(['2026-10-08 09:00:00', '2026-10-08 10:00:00', '2026-10-08 10:20:00', '2026-10-08 10:40:00'], $slots);
        $this->assertFalse(app(AvailabilityService::class)->isBookableSlot($professional, Carbon::parse('2026-10-08 09:20:00')));
    }

    public function test_a_sobreturno_over_a_surgery_is_rejected(): void
    {
        $professional = $this->professionalWithWindow();
        $this->surgeryFor($professional, '2026-10-08 14:00:00', '2026-10-08 15:00:00');
        $patient = $this->makePatient();
        $professional->patients()->syncWithoutDetaching([$patient->id]);

        $this->actingAs($professional->user)
            ->postJson('/appointments', [
                'professional_id' => $professional->id,
                'starts_at' => '2026-10-08 14:20:00',
                'patient_id' => $patient->id,
                'specialty_id' => $professional->specialties()->firstOrFail()->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('starts_at');

        $this->assertDatabaseMissing('appointments', ['professional_id' => $professional->id, 'starts_at' => '2026-10-08 14:20:00']);
    }

    public function test_my_agenda_sends_the_week_with_own_surgeries(): void
    {
        $professional = $this->professionalWithWindow();
        $mine = $this->surgeryFor($professional, '2026-10-09 18:00:00', '2026-10-09 19:00:00');
        $this->surgeryFor($this->makeProfessional(), '2026-10-09 08:00:00', '2026-10-09 09:00:00');
        $this->surgeryFor($professional, '2026-10-20 08:00:00', '2026-10-20 09:00:00');

        $this->actingAs($professional->user)
            ->get('/profesional/agenda?date=2026-10-08&start=2026-10-07')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Professional/Agenda')
                ->where('selectedDate', '2026-10-08')
                ->where('week.start', '2026-10-07')
                ->where('week.days', 7)
                ->has('week.windows', 1)
                ->has('week.surgeries', 1)
                ->where('week.surgeries.0.id', $mine->id)
                ->missing('staff'));

        /* A start that does not contain the selected day falls back to the day. */
        $this->actingAs($professional->user)
            ->get('/profesional/agenda?date=2026-10-20&start=2026-10-07')
            ->assertInertia(fn (Assert $page) => $page->where('week.start', '2026-10-20'));
    }

    public function test_staff_agenda_is_a_full_page_and_the_old_modal_link_redirects(): void
    {
        $admin = $this->makeAdmin();
        $professional = $this->professionalWithWindow();

        $this->actingAs($admin)
            ->get('/admin/profesionales/'.$professional->id.'/agenda?date=2026-10-08')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Professional/Agenda')
                ->where('staff.professionalId', $professional->id)
                ->where('staff.name', $professional->display_name)
                ->where('week.start', '2026-10-08'));

        $this->actingAs($admin)
            ->get('/admin/profesionales?agenda='.$professional->id)
            ->assertRedirect('/admin/profesionales/'.$professional->id.'/agenda');

        $this->actingAs($professional->user)
            ->get('/admin/profesionales/'.$professional->id.'/agenda')
            ->assertForbidden();
    }

    private function professionalWithWindow(): Professional
    {
        $professional = $this->makeProfessional();
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-08 09:00:00',
            'ends_at' => '2026-10-08 11:00:00',
        ]);

        return $professional;
    }

    private function surgeryFor(Professional $professional, string $startsAt, string $endsAt): Surgery
    {
        return Surgery::factory()->scheduled(Carbon::parse($startsAt))->create([
            'professional_id' => $professional->id,
            'patient_id' => $this->makePatient()->id,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
        ]);
    }
}
