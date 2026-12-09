<?php

namespace Tests\Feature;

use App\Enums\SurgeryStatus;
use App\Models\Appointment;
use App\Models\AvailabilityException;
use App\Models\AvailabilityRule;
use App\Models\HealthInsurance;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Specialty;
use App\Models\Surgery;
use App\Services\WeeklyScheduleService;
use Database\Seeders\StagingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * Staging data: the sanatorio's staff with weekly schedules, patients, reservations and surgeries that respect
 * the business rules (no overlaps, surgeries off the professional's reservations, «Turnos a reprogramar»).
 */
class StagingSeederTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-12-03 10:30:00'));
        $this->seed(StagingSeeder::class);
    }

    public function test_it_loads_the_catalog_and_the_staff_of_the_sanatorio(): void
    {
        foreach (StagingSeeder::SPECIALTIES as $name) {
            $this->assertTrue(Specialty::query()->where('name', $name)->exists(), $name);
        }
        foreach (StagingSeeder::HEALTH_INSURANCES as $name) {
            $this->assertTrue(HealthInsurance::query()->where('name', $name)->exists(), $name);
        }

        $this->assertSame(29, Professional::query()->count());
        $this->assertSame(29, Professional::query()->has('specialties')->count());
        $this->assertSame(29, AvailabilityRule::query()->distinct()->count('professional_id'));
        $this->assertSame(4, Professional::query()->whereNotNull('user_id')->count());
        $videla = Professional::query()->where('name', 'Ángeles Videla Lynch')->firstOrFail();
        $this->assertEqualsCanonicalizing(['Cardiología', 'Hemodinamia'], $videla->specialties->pluck('name')->all());

        $this->assertSame(80, Patient::query()->count());
        $this->assertSame(6, Patient::query()->whereNotNull('user_id')->count());
        $this->assertSame(0, Patient::query()->whereNull('address')->count());
        $this->assertSame(0, Patient::query()->whereNotNull('health_insurance_id')->whereNull('affiliate_number')->count());
        $this->assertGreaterThan(0, Patient::query()->whereNull('health_insurance_id')->count());
    }

    public function test_reservations_are_past_and_future_without_clashes(): void
    {
        $this->assertGreaterThan(500, Appointment::query()->where('starts_at', '<', now())->count());
        $this->assertGreaterThan(300, Appointment::query()->where('starts_at', '>', now())->count());
        $this->assertSame(0, Appointment::query()->where('starts_at', '>', now())->whereNotNull('attendance')->count());
        $this->assertGreaterThan(0, Appointment::query()->where('attendance', 'absent')->count());

        $patientClashes = Appointment::query()
            ->selectRaw('patient_id, starts_at, count(*) as total')
            ->groupBy('patient_id', 'starts_at')
            ->havingRaw('count(*) > 1')
            ->count();
        $this->assertSame(0, $patientClashes);

        Appointment::query()->with('professional')->get()->each(function (Appointment $appointment): void {
            $this->assertSame(
                (int) $appointment->professional->slot_duration_minutes,
                (int) $appointment->starts_at->diffInMinutes($appointment->ends_at),
            );
        });
    }

    public function test_vacation_congress_and_old_schedule_leave_reservations_to_reschedule(): void
    {
        $service = app(WeeklyScheduleService::class);

        $rojo = Professional::query()->where('name', 'Sabrina Rojo')->firstOrFail();
        $rios = Professional::query()->where('name', 'Miguel Ríos')->firstOrFail();
        $heredia = Professional::query()->where('name', 'Roberto Heredia')->firstOrFail();

        $this->assertTrue($service->pendingAppointments($rojo)->contains('reason', 'Excepción: Vacaciones'));
        $this->assertTrue($service->pendingAppointments($rios)->contains('reason', 'Excepción: Congreso'));
        $this->assertTrue($service->pendingAppointments($heredia)->contains('reason', 'Fuera del horario'));

        $becerra = Professional::query()->where('name', 'Johanna Becerra')->firstOrFail();
        $sick = AvailabilityException::query()->where('professional_id', $becerra->id)->firstOrFail();
        $this->assertSame(0, Appointment::query()
            ->where('professional_id', $becerra->id)
            ->whereDate('starts_at', '>=', $sick->starts_on)
            ->whereDate('starts_at', '<=', $sick->ends_on)
            ->count());
    }

    public function test_surgeries_cover_every_state_and_never_overlap(): void
    {
        foreach (SurgeryStatus::cases() as $status) {
            $this->assertTrue(Surgery::query()->where('status', $status)->exists(), $status->value);
        }
        $this->assertSame(0, Surgery::query()->whereIn('status', [SurgeryStatus::Pending, SurgeryStatus::Requested])->whereNull('health_insurance_id')->count());

        $scheduled = Surgery::query()->where('status', SurgeryStatus::Scheduled)->orderBy('starts_at')->get();
        $this->assertTrue($scheduled->contains(fn (Surgery $surgery) => $surgery->starts_at->isPast()));
        $this->assertTrue($scheduled->contains(fn (Surgery $surgery) => $surgery->starts_at->isFuture()));

        foreach ($scheduled as $surgery) {
            $this->assertSame(1, Surgery::query()
                ->where('status', SurgeryStatus::Scheduled)
                ->where('starts_at', '<', $surgery->ends_at)
                ->where('ends_at', '>', $surgery->starts_at)
                ->count());
            $this->assertFalse(Appointment::query()
                ->where('professional_id', $surgery->professional_id)
                ->where('starts_at', '<', $surgery->ends_at)
                ->where('ends_at', '>', $surgery->starts_at)
                ->exists());
        }
    }

    public function test_running_it_again_does_nothing(): void
    {
        $appointments = Appointment::query()->count();

        $this->seed(StagingSeeder::class);

        $this->assertSame(29, Professional::query()->count());
        $this->assertSame($appointments, Appointment::query()->count());
    }
}
