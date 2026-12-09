<?php

namespace Tests\Feature;

use App\Enums\Permission;
use App\Models\AvailabilityRule;
use App\Models\ClinicSchedule;
use App\Models\ClinicScheduleException;
use App\Models\Professional;
use App\Services\AvailabilityService;
use App\Support\RoleRedirector;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

class ClinicScheduleTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        Carbon::setTestNow(Carbon::parse('2026-10-15 10:00:00'));
    }

    public function test_only_super_admin_can_edit_the_sanatorium_schedule(): void
    {
        $this->assertContains('clinic.manage', Permission::namesForRole('super_admin'));
        $this->assertNotContains('clinic.manage', Permission::namesForRole('admin'));

        $patient = $this->makePatient();
        $professional = $this->makeProfessional();
        $admin = $this->makeAdmin();

        $exception = ClinicScheduleException::query()->create([
            'date' => '2026-12-25',
            'closed' => true,
        ]);

        foreach ([$patient->user, $professional->user, $admin] as $user) {
            $this->actingAs($user)->get('/admin/configuracion/sanatorio')->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->patch('/admin/configuracion/sanatorio', [
                'open_days' => [1, 2, 3, 4, 5],
                'opens_at' => '08:00',
                'closes_at' => '18:00',
            ])->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => '2026-12-24',
                'closed' => true,
            ])->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->delete('/admin/configuracion/sanatorio/excepciones/'.$exception->id)
                ->assertRedirect(RoleRedirector::landing($user));
        }

        $this->assertDatabaseHas('clinic_schedule_exceptions', ['id' => $exception->id]);

        $this->actingAs($this->makeSuperAdmin())
            ->get('/admin/configuracion/sanatorio')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Clinic')
                ->where('clinic.openDays', [1, 2, 3, 4, 5, 6, 7])
                ->where('clinic.opensAt', '07:00')
                ->where('clinic.closesAt', '21:00')
                ->has('clinic.exceptions', 1)
                ->where('clinic.exceptions.0.date', '2026-12-25')
                ->where('clinic.exceptions.0.closed', true));
    }

    public function test_super_admin_saves_open_days_and_hours(): void
    {
        $this->actingAs($this->makeSuperAdmin())
            ->from('/admin/configuracion/sanatorio')
            ->patch('/admin/configuracion/sanatorio', [
                'open_days' => [1, 2, 3, 4, 5, 6],
                'opens_at' => '08:00',
                'closes_at' => '18:00',
            ])
            ->assertRedirect('/admin/configuracion/sanatorio')
            ->assertSessionHas('toast', fn (array $toast): bool => ($toast['message'] ?? '') === 'Guardaste el horario del sanatorio.');

        $schedule = ClinicSchedule::query()->firstOrFail();
        $this->assertSame([1, 2, 3, 4, 5, 6], array_map(intval(...), $schedule->open_days));
        $this->assertSame('08:00:00', substr((string) $schedule->opens_at, 0, 8));
        $this->assertSame('18:00:00', substr((string) $schedule->closes_at, 0, 8));
    }

    public function test_schedule_requires_a_day_and_a_closing_time_after_opening(): void
    {
        $this->actingAs($this->makeSuperAdmin())
            ->from('/admin/configuracion/sanatorio')
            ->patch('/admin/configuracion/sanatorio', [
                'open_days' => [],
                'ranges' => [['start' => '18:00', 'end' => '08:00']],
            ])
            ->assertSessionHasErrors('open_days');

        $this->actingAs($this->makeSuperAdmin())
            ->from('/admin/configuracion/sanatorio')
            ->patch('/admin/configuracion/sanatorio', [
                'open_days' => [1],
                'ranges' => [['start' => '18:00', 'end' => '08:00']],
            ])
            ->assertSessionHasErrors('ranges');
    }

    public function test_closed_day_and_hours_outside_the_schedule_cannot_be_programmed(): void
    {
        ClinicSchedule::query()->firstOrFail()->update([
            'open_days' => [1, 2, 3, 4, 5, 6],
            'ranges' => [['start' => '08:00', 'end' => '18:00']],
            'opens_at' => '08:00:00',
            'closes_at' => '18:00:00',
        ]);

        $professional = $this->makeProfessional();
        $sunday = '2026-10-18';
        $thursday = '2026-10-22';

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/rules', [
                'weekdays' => [4],
                'ranges' => [['start' => '07:00', 'end' => '09:00']],
            ])
            ->assertSessionHasErrors('ranges');

        $this->assertDatabaseCount('availability_rules', 0);

        /* d98: the sanatorium is the authority: no schedule can be loaded for a weekday it does not open. */
        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/rules', [
                'weekdays' => [4, 7],
                'ranges' => [['start' => '08:00', 'end' => '10:00']],
            ])
            ->assertSessionHasErrors('weekdays');

        $this->assertDatabaseCount('availability_rules', 0);

        $this->actingAs($professional->user)
            ->post('/agenda/rules', [
                'weekdays' => [4],
                'ranges' => [['start' => '08:00', 'end' => '10:00']],
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertDatabaseCount('availability_rules', 1);
        $this->assertCount(6, $this->slots($professional, $thursday));
        $this->assertCount(0, $this->slots($professional, $sunday));

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/windows', [
                'starts_at' => $sunday.' 09:00:00',
            ])
            ->assertSessionHasErrors('dates');

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/windows', [
                'starts_at' => $thursday.' 17:50:00',
            ])
            ->assertSessionHasErrors('ranges');

        $this->assertDatabaseCount('availability_windows', 0);
    }

    public function test_a_closed_exception_hides_the_slots_of_the_weekly_schedule(): void
    {
        $professional = $this->makeProfessional();
        $thursday = '2026-10-22';
        $this->rule($professional, '08:00', '12:00');

        $this->actingAs($this->makeSuperAdmin())
            ->from('/admin/configuracion/sanatorio')
            ->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => $thursday,
                'closed' => true,
                'label' => 'Feriado',
            ])
            ->assertRedirect('/admin/configuracion/sanatorio')
            ->assertSessionHas('toast', fn (array $toast): bool => ($toast['message'] ?? '') === 'Agregaste la excepción.');

        $this->assertDatabaseHas('clinic_schedule_exceptions', [
            'date' => $thursday,
            'closed' => true,
            'label' => 'Feriado',
        ]);

        $this->assertCount(0, $this->slots($professional, $thursday));
        $this->assertCount(12, $this->slots($professional, '2026-10-29'));
        $this->assertFalse(app(AvailabilityService::class)->isBookableSlot($professional, Carbon::parse($thursday.' 09:00:00')));
    }

    public function test_an_exception_with_different_hours_replaces_the_weekly_schedule(): void
    {
        $professional = $this->makeProfessional();
        $thursday = '2026-10-22';
        $this->rule($professional, '08:00', '12:00');

        $this->actingAs($this->makeSuperAdmin())
            ->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => $thursday,
                'closed' => false,
                'opens_at' => '09:00',
                'closes_at' => '11:00',
                'label' => 'Nochebuena',
            ])
            ->assertRedirect();

        $slots = $this->slots($professional, $thursday);

        $this->assertSame($thursday.' 09:00:00', $slots->first()['starts_at'] ?? null);
        $this->assertTrue($slots->every(fn (array $slot): bool => $slot['starts_at'] >= $thursday.' 09:00:00' && $slot['ends_at'] <= $thursday.' 11:00:00'));
        $this->assertFalse(app(AvailabilityService::class)->isBookableSlot($professional, Carbon::parse($thursday.' 08:00:00')));
        $this->assertTrue(app(AvailabilityService::class)->isBookableSlot($professional, Carbon::parse($thursday.' 09:00:00')));
    }

    public function test_exception_requires_a_unique_date_and_a_closing_time_when_open(): void
    {
        $admin = $this->makeSuperAdmin();

        $this->actingAs($admin)
            ->from('/admin/configuracion/sanatorio')
            ->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => '',
                'closed' => false,
                'ranges' => [['start' => '18:00', 'end' => '08:00']],
            ])
            ->assertSessionHasErrors(['date', 'ranges']);

        $this->actingAs($admin)
            ->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => '2026-12-25',
                'closed' => true,
                'label' => 'Navidad',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->from('/admin/configuracion/sanatorio')
            ->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => '2026-12-25',
                'closed' => false,
                'opens_at' => '08:00',
                'closes_at' => '12:00',
            ])
            ->assertSessionHasErrors('date');

        $exception = ClinicScheduleException::query()->firstOrFail();

        $this->actingAs($admin)
            ->from('/admin/configuracion/sanatorio')
            ->delete('/admin/configuracion/sanatorio/excepciones/'.$exception->id)
            ->assertRedirect('/admin/configuracion/sanatorio')
            ->assertSessionHas('toast', fn (array $toast): bool => ($toast['message'] ?? '') === 'Quitaste la excepción.');

        $this->assertDatabaseCount('clinic_schedule_exceptions', 0);
    }

    public function test_an_open_exception_can_open_a_weekly_closed_day(): void
    {
        ClinicSchedule::query()->firstOrFail()->update([
            'open_days' => [1, 2, 3, 4, 5],
            'ranges' => [['start' => '08:00', 'end' => '18:00']],
            'opens_at' => '08:00:00',
            'closes_at' => '18:00:00',
        ]);

        $sunday = '2026-10-18';
        $professional = $this->makeProfessional();
        $this->rule($professional, '10:00', '12:00', [7]);

        $this->assertCount(0, $this->slots($professional, $sunday));

        $this->actingAs($this->makeSuperAdmin())
            ->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => $sunday,
                'closed' => false,
                'opens_at' => '10:00',
                'closes_at' => '13:00',
            ])
            ->assertRedirect();

        $this->assertCount(6, $this->slots($professional, $sunday));
    }

    public function test_a_professional_cannot_load_exceptions_for_days_the_sanatorium_is_closed(): void
    {
        ClinicSchedule::query()->firstOrFail()->update([
            'open_days' => [1, 2, 3, 4, 5],
            'ranges' => [['start' => '08:00', 'end' => '12:00'], ['start' => '14:00', 'end' => '18:00']],
            'opens_at' => '08:00:00',
            'closes_at' => '18:00:00',
        ]);
        $professional = $this->makeProfessional();
        $sunday = '2026-10-18';

        /* «Otro horario» on a closed day, or outside the franjas of an open one. */
        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/exceptions', ['mode' => 'custom', 'starts_on' => $sunday, 'ends_on' => $sunday, 'ranges' => [['start' => '09:00', 'end' => '10:00']]])
            ->assertSessionHasErrors('starts_on');
        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/exceptions', ['mode' => 'custom', 'starts_on' => '2026-10-20', 'ends_on' => '2026-10-20', 'ranges' => [['start' => '11:00', 'end' => '15:00']]])
            ->assertSessionHasErrors('ranges');
        /* «No atiende» on a day that is closed anyway. */
        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => $sunday, 'ends_on' => $sunday, 'reason' => 'Enfermedad'])
            ->assertSessionHasErrors('starts_on');
        /* A range that includes open days is fine (vacations over a weekend). */
        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => '2026-10-16', 'ends_on' => '2026-10-19', 'reason' => 'Vacaciones'])
            ->assertSessionHasNoErrors();
        /* A rule outside the lunch break. */
        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/rules', ['weekdays' => [2], 'ranges' => [['start' => '11:00', 'end' => '15:00']]])
            ->assertSessionHasErrors('ranges');

        $this->assertDatabaseCount('availability_exceptions', 1);
        $this->assertDatabaseCount('availability_rules', 0);
    }

    public function test_the_weekly_schedule_takes_several_franjas_a_day(): void
    {
        $this->actingAs($this->makeSuperAdmin())
            ->from('/admin/configuracion/sanatorio')
            ->patch('/admin/configuracion/sanatorio', [
                'open_days' => [1, 2, 3, 4, 5],
                'ranges' => [['start' => '14:00', 'end' => '20:00'], ['start' => '08:00', 'end' => '12:00']],
            ])
            ->assertRedirect('/admin/configuracion/sanatorio')
            ->assertSessionHasNoErrors();

        $schedule = ClinicSchedule::query()->firstOrFail();
        $this->assertEquals([['start' => '08:00', 'end' => '12:00'], ['start' => '14:00', 'end' => '20:00']], $schedule->ranges);
        $this->assertSame('08:00', substr((string) $schedule->opens_at, 0, 5));
        $this->assertSame('20:00', substr((string) $schedule->closes_at, 0, 5));

        $thursday = '2026-10-22';
        $professional = $this->makeProfessional();
        $this->rule($professional, '08:00', '20:00');

        $starts = $this->slots($professional, $thursday)->pluck('starts_at');
        $this->assertTrue($starts->contains($thursday.' 11:40:00'));
        $this->assertFalse($starts->contains($thursday.' 12:00:00'));
        $this->assertFalse($starts->contains($thursday.' 13:40:00'));
        $this->assertTrue($starts->contains($thursday.' 14:00:00'));

        $this->actingAs($this->makeSuperAdmin())
            ->from('/admin/configuracion/sanatorio')
            ->patch('/admin/configuracion/sanatorio', [
                'open_days' => [4],
                'ranges' => [['start' => '08:00', 'end' => '13:00'], ['start' => '12:00', 'end' => '18:00']],
            ])
            ->assertSessionHasErrors('ranges');
    }

    public function test_an_otro_horario_exception_takes_several_franjas(): void
    {
        $thursday = '2026-10-22';
        $professional = $this->makeProfessional();
        $this->rule($professional, '08:00', '20:00');

        $this->actingAs($this->makeSuperAdmin())
            ->post('/admin/configuracion/sanatorio/excepciones', [
                'date' => $thursday,
                'closed' => false,
                'ranges' => [['start' => '15:00', 'end' => '16:00'], ['start' => '09:00', 'end' => '10:00']],
                'label' => 'Reducido',
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $exception = ClinicScheduleException::query()->firstOrFail();
        $this->assertEquals([['start' => '09:00', 'end' => '10:00'], ['start' => '15:00', 'end' => '16:00']], $exception->ranges);

        $starts = $this->slots($professional, $thursday)->pluck('starts_at');
        $this->assertTrue($starts->contains($thursday.' 09:00:00'));
        $this->assertFalse($starts->contains($thursday.' 10:00:00'));
        $this->assertTrue($starts->contains($thursday.' 15:40:00'));
        $this->assertFalse($starts->contains($thursday.' 16:00:00'));

        $this->actingAs($this->makeSuperAdmin())
            ->from('/admin/configuracion/sanatorio')
            ->get('/admin/configuracion/sanatorio')
            ->assertInertia(fn ($page) => $page
                ->where('clinic.exceptions.0.ranges', [['start' => '09:00', 'end' => '10:00'], ['start' => '15:00', 'end' => '16:00']])
                ->where('clinic.ranges', [['start' => '07:00', 'end' => '21:00']]));
    }

    /**
     * @param  list<int>  $weekdays
     */
    private function rule(Professional $professional, string $start, string $end, array $weekdays = [4]): void
    {
        AvailabilityRule::query()->create([
            'professional_id' => $professional->id,
            'weekdays' => $weekdays,
            'ranges' => [['start' => $start, 'end' => $end]],
        ]);
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function slots(Professional $professional, string $date): Collection
    {
        return app(AvailabilityService::class)->calculateSlots(
            $professional,
            Carbon::parse($date)->startOfDay(),
            Carbon::parse($date)->endOfDay(),
        );
    }
}
