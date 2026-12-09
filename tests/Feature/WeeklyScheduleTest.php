<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\AvailabilityException;
use App\Models\AvailabilityRule;
use App\Models\Professional;
use App\Services\AvailabilityService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d63: weekly schedule (rules) with exceptions; franjas are computed and reservations left outside are listed
 * in «Turnos a reprogramar». 2026-10-07 is a Wednesday; 2026-10-08 a Thursday (ISO 4).
 */
class WeeklyScheduleTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 08:00:00'));
    }

    public function test_a_rule_offers_slots_every_week_on_its_weekdays(): void
    {
        $professional = $this->makeProfessional();

        $this->actingAs($professional->user)
            ->post('/agenda/rules', [
                'weekdays' => [4],
                'ranges' => [['start' => '09:00', 'end' => '10:00'], ['start' => '15:00', 'end' => '15:40']],
            ])
            ->assertRedirect()
            ->assertSessionHas('toast.message', 'Guardaste el horario.');

        $this->assertSame([
            '2026-10-08 09:00:00', '2026-10-08 09:20:00', '2026-10-08 09:40:00',
            '2026-10-08 15:00:00', '2026-10-08 15:20:00',
        ], $this->slots($professional, '2026-10-08'));
        $this->assertCount(5, $this->slots($professional, '2026-10-15'));
        $this->assertSame([], $this->slots($professional, '2026-10-09'));
    }

    public function test_exceptions_remove_or_replace_the_rules(): void
    {
        $professional = $this->makeProfessional();
        AvailabilityRule::query()->create(['professional_id' => $professional->id, 'weekdays' => [4, 5], 'ranges' => [['start' => '09:00', 'end' => '11:00']]]);

        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => '2026-10-08', 'ends_on' => '2026-10-08', 'all_day' => true, 'reason' => 'Enfermedad'])
            ->assertRedirect();
        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => '2026-10-09', 'ends_on' => '2026-10-09', 'all_day' => false, 'opens_at' => '09:00', 'closes_at' => '10:00', 'reason' => 'Trámite personal'])
            ->assertRedirect();
        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'custom', 'starts_on' => '2026-10-15', 'ends_on' => '2026-10-15', 'opens_at' => '14:00', 'closes_at' => '14:40'])
            ->assertRedirect();

        $this->assertSame([], $this->slots($professional, '2026-10-08'));
        /* «No atiende» is always the whole day: the hours sent are ignored (d94). */
        $this->assertSame([], $this->slots($professional, '2026-10-09'));
        $this->assertTrue(AvailabilityException::query()->where('starts_on', '2026-10-09')->firstOrFail()->all_day);
        $this->assertSame(['2026-10-15 14:00:00', '2026-10-15 14:20:00'], $this->slots($professional, '2026-10-15'));
        $this->assertCount(6, $this->slots($professional, '2026-10-16'));
    }

    public function test_no_sobreturno_can_be_loaded_on_a_day_the_professional_does_not_attend(): void
    {
        $professional = $this->makeProfessional();

        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => '2026-10-08', 'ends_on' => '2026-10-08', 'reason' => 'Enfermedad'])
            ->assertSessionHasNoErrors();

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/windows', ['starts_at' => '2026-10-08 09:00:00'])
            ->assertSessionHasErrors('starts_at');

        $this->assertDatabaseCount('availability_windows', 0);

        /* The next day is not affected. */
        $this->actingAs($professional->user)
            ->post('/agenda/windows', ['starts_at' => '2026-10-09 09:00:00'])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseCount('availability_windows', 1);
    }

    public function test_a_no_atiende_day_offers_nothing_anywhere(): void
    {
        $professional = $this->makeProfessional();
        AvailabilityRule::query()->create(['professional_id' => $professional->id, 'weekdays' => [4, 5], 'ranges' => [['start' => '09:00', 'end' => '11:00']]]);
        $appointment = $this->appointment($professional, '2026-10-09 09:00:00');

        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => '2026-10-08', 'ends_on' => '2026-10-08', 'reason' => 'Enfermedad'])
            ->assertSessionHasNoErrors();

        /* No patient can book it, nobody can be rescheduled onto it, not even as sobreturno. */
        $this->assertSame([], $this->slots($professional, '2026-10-08'));
        $this->assertFalse(app(AvailabilityService::class)->isBookableSlot($professional, Carbon::parse('2026-10-08 09:00:00')));
        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->patch("/appointments/{$appointment->id}/reschedule", ['starts_at' => '2026-10-08 09:00:00'])
            ->assertSessionHasErrors();
        $this->assertDatabaseHas('appointments', ['id' => $appointment->id, 'starts_at' => '2026-10-09 09:00:00']);

        /* The calendars learn which days are off (orange). */
        $this->actingAs($professional->user)
            ->getJson("/appointments/{$appointment->id}/reschedule-options?date=2026-10-08&month=2026-10-01")
            ->assertOk()
            ->assertJsonPath('offDays', ['2026-10-08']);
        $this->actingAs($professional->user)
            ->getJson("/professionals/{$professional->id}/slot-options?date=2026-10-08&month=2026-10-01")
            ->assertOk()
            ->assertJsonPath('offDays', ['2026-10-08']);
    }

    public function test_an_otro_horario_exception_takes_several_franjas(): void
    {
        $professional = $this->makeProfessional();
        AvailabilityRule::query()->create(['professional_id' => $professional->id, 'weekdays' => [4], 'ranges' => [['start' => '09:00', 'end' => '13:00'], ['start' => '15:00', 'end' => '18:00']]]);

        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', [
                'mode' => 'custom',
                'starts_on' => '2026-10-15',
                'ends_on' => '2026-10-15',
                'ranges' => [['start' => '15:00', 'end' => '16:00'], ['start' => '09:00', 'end' => '10:00']],
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $exception = AvailabilityException::query()->firstOrFail();
        $this->assertEquals([['start' => '09:00', 'end' => '10:00'], ['start' => '15:00', 'end' => '16:00']], $exception->ranges);
        $this->assertSame('09:00', substr((string) $exception->opens_at, 0, 5));
        $this->assertSame('16:00', substr((string) $exception->closes_at, 0, 5));

        $this->assertSame([
            '2026-10-15 09:00:00', '2026-10-15 09:20:00', '2026-10-15 09:40:00',
            '2026-10-15 15:00:00', '2026-10-15 15:20:00', '2026-10-15 15:40:00',
        ], $this->slots($professional, '2026-10-15'));

        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', [
                'mode' => 'custom',
                'starts_on' => '2026-10-22',
                'ends_on' => '2026-10-22',
                'ranges' => [['start' => '09:00', 'end' => '11:00'], ['start' => '10:00', 'end' => '12:00']],
            ])
            ->assertSessionHasErrors('ranges');
    }

    public function test_reservations_left_outside_are_listed_to_reschedule(): void
    {
        $professional = $this->makeProfessional();
        $rule = AvailabilityRule::query()->create(['professional_id' => $professional->id, 'weekdays' => [4], 'ranges' => [['start' => '09:00', 'end' => '11:00']]]);
        $kept = $this->appointment($professional, '2026-10-08 09:00:00');
        $moved = $this->appointment($professional, '2026-10-08 10:20:00');
        $sick = $this->appointment($professional, '2026-10-15 09:00:00');

        /* Saving never rejects because of reservations. */
        $this->actingAs($professional->user)
            ->put('/agenda/rules/'.$rule->id, ['weekdays' => [4], 'ranges' => [['start' => '09:00', 'end' => '10:00']]])
            ->assertRedirect()
            ->assertSessionHasNoErrors();
        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => '2026-10-15', 'ends_on' => '2026-10-15', 'all_day' => true, 'reason' => 'Congreso'])
            ->assertSessionHasNoErrors();

        $this->actingAs($professional->user)
            ->get('/profesional/agenda?date=2026-10-08')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Professional/Agenda')
                ->has('schedule.rules', 1)
                ->has('schedule.exceptions', 1)
                ->has('schedule.pending', 2)
                ->where('schedule.pending.0.id', $moved->id)
                ->where('schedule.pending.0.reason', 'Fuera del horario')
                ->where('schedule.pending.1.id', $sick->id)
                ->where('schedule.pending.1.reason', 'Excepción: Congreso'));

        $this->assertDatabaseHas('appointments', ['id' => $kept->id]);
    }

    public function test_invalid_rules_and_exceptions_are_rejected(): void
    {
        $professional = $this->makeProfessional();
        AvailabilityRule::query()->create(['professional_id' => $professional->id, 'weekdays' => [1, 2], 'ranges' => [['start' => '09:00', 'end' => '12:00']]]);

        $this->actingAs($professional->user)
            ->post('/agenda/rules', ['weekdays' => [2, 3], 'ranges' => [['start' => '11:00', 'end' => '13:00']]])
            ->assertSessionHasErrors('ranges');
        $this->actingAs($professional->user)
            ->post('/agenda/rules', ['weekdays' => [3], 'ranges' => [['start' => '09:00', 'end' => '11:00'], ['start' => '10:00', 'end' => '12:00']]])
            ->assertSessionHasErrors('ranges');
        $this->actingAs($professional->user)
            ->post('/agenda/rules', ['weekdays' => [3], 'ranges' => [['start' => '06:00', 'end' => '08:00']]])
            ->assertSessionHasErrors('ranges');
        $this->actingAs($professional->user)
            ->post('/agenda/rules', ['weekdays' => [], 'ranges' => [['start' => '09:00', 'end' => '10:00']]])
            ->assertSessionHasErrors('weekdays');
        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'off', 'starts_on' => '2026-10-01', 'ends_on' => '2026-10-02', 'all_day' => true])
            ->assertSessionHasErrors('starts_on');

        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'custom', 'starts_on' => '2026-10-12', 'ends_on' => '2026-10-14', 'opens_at' => '09:00', 'closes_at' => '10:00'])
            ->assertSessionHasNoErrors();
        $this->actingAs($professional->user)
            ->post('/agenda/exceptions', ['mode' => 'custom', 'starts_on' => '2026-10-14', 'ends_on' => '2026-10-14', 'opens_at' => '15:00', 'closes_at' => '16:00'])
            ->assertSessionHasErrors('starts_on');

        $this->assertSame(1, AvailabilityRule::query()->count());
        $this->assertSame(1, AvailabilityException::query()->count());
    }

    public function test_staff_edits_any_professional_and_owners_only_their_own(): void
    {
        $admin = $this->makeAdmin();
        $professional = $this->makeProfessional();
        $other = $this->makeProfessional();
        $foreign = AvailabilityRule::query()->create(['professional_id' => $other->id, 'weekdays' => [1], 'ranges' => [['start' => '09:00', 'end' => '10:00']]]);

        $this->actingAs($admin)
            ->post('/professionals/'.$professional->id.'/rules', ['weekdays' => [4], 'ranges' => [['start' => '09:00', 'end' => '10:00']]])
            ->assertRedirect();
        $this->assertSame(1, AvailabilityRule::query()->where('professional_id', $professional->id)->count());

        $this->actingAs($professional->user)
            ->delete('/agenda/rules/'.$foreign->id)
            ->assertNotFound();
        $this->actingAs($professional->user)
            ->post('/professionals/'.$other->id.'/rules', ['weekdays' => [4], 'ranges' => [['start' => '09:00', 'end' => '10:00']]])
            ->assertRedirect('/profesional');

        $this->assertDatabaseHas('availability_rules', ['id' => $foreign->id]);
    }

    public function test_staff_edits_and_removes_rules_and_exceptions_of_a_professional(): void
    {
        $admin = $this->makeAdmin();
        $professional = $this->makeProfessional();
        $rule = AvailabilityRule::query()->create(['professional_id' => $professional->id, 'weekdays' => [4], 'ranges' => [['start' => '09:00', 'end' => '11:00']]]);
        $exception = AvailabilityException::query()->create([
            'professional_id' => $professional->id,
            'starts_on' => '2026-10-15',
            'ends_on' => '2026-10-15',
            'mode' => AvailabilityException::MODE_OFF,
            'all_day' => true,
            'reason' => 'Enfermedad',
        ]);

        $this->actingAs($admin)
            ->from('/admin/profesionales/'.$professional->id.'/agenda')
            ->put('/professionals/'.$professional->id.'/rules/'.$rule->id, ['weekdays' => [5], 'ranges' => [['start' => '09:00', 'end' => '12:00']]])
            ->assertRedirect('/admin/profesionales/'.$professional->id.'/agenda')
            ->assertSessionHasNoErrors();
        $this->assertSame([5], array_map(intval(...), $rule->refresh()->weekdays));

        $this->actingAs($admin)
            ->from('/admin/profesionales/'.$professional->id.'/agenda')
            ->delete('/professionals/'.$professional->id.'/exceptions/'.$exception->id)
            ->assertRedirect('/admin/profesionales/'.$professional->id.'/agenda');
        $this->assertDatabaseMissing('availability_exceptions', ['id' => $exception->id]);

        $this->actingAs($admin)
            ->from('/admin/profesionales/'.$professional->id.'/agenda')
            ->delete('/professionals/'.$professional->id.'/rules/'.$rule->id)
            ->assertRedirect('/admin/profesionales/'.$professional->id.'/agenda');
        $this->assertDatabaseMissing('availability_rules', ['id' => $rule->id]);
    }

    /**
     * @return list<string>
     */
    private function slots(Professional $professional, string $date): array
    {
        return app(AvailabilityService::class)
            ->calculateSlots($professional, Carbon::parse($date)->startOfDay(), Carbon::parse($date)->endOfDay())
            ->pluck('starts_at')
            ->all();
    }

    private function appointment(Professional $professional, string $startsAt): Appointment
    {
        return Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $this->makePatient()->id,
            'specialty_id' => $professional->specialties()->firstOrFail()->id,
            'starts_at' => $startsAt,
            'ends_at' => Carbon::parse($startsAt)->addMinutes(20)->format('Y-m-d H:i:s'),
        ]);
    }
}
