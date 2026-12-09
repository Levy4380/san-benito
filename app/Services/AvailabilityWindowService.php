<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class AvailabilityWindowService
{
    public function createShortWindow(Professional $professional, string $startsAt): AvailabilityWindow
    {
        $start = Carbon::parse($startsAt);
        $end = $start->copy()->addMinutes((int) $professional->slot_duration_minutes);

        $this->assertValidWindow($professional, $start, $end);

        return AvailabilityWindow::query()->create([
            'professional_id' => $professional->id,
            'starts_at' => $start,
            'ends_at' => $end,
        ]);
    }

    /**
     * d100: a sobreturno is a short window that is exactly one reservation. When that reservation moves or is
     * cancelled, the window must go too, or the empty franja keeps offering «Asignar turno» outside the schedule.
     * Call it after the reservation left [$start, $end). A window with another reservation inside is kept.
     */
    public function releaseSobreturno(Professional $professional, Carbon $start, Carbon $end): void
    {
        $stillBooked = Appointment::query()
            ->forProfessional($professional)
            ->overlapping($start, $end)
            ->exists();

        if ($stillBooked) {
            return;
        }

        AvailabilityWindow::query()
            ->forProfessional($professional)
            ->where('starts_at', $start)
            ->where('ends_at', $end)
            ->delete();
    }

    public function delete(AvailabilityWindow $window): void
    {
        $hasAppointments = Appointment::query()
            ->forProfessional($window->professional_id)
            ->overlapping($window->starts_at, $window->ends_at)
            ->exists();

        if ($hasAppointments) {
            throw ValidationException::withMessages([
                'window' => 'No se puede borrar la franja porque tiene turnos reservados.',
            ]);
        }

        $window->delete();
    }

    public function assertOwnedBy(User $user, Professional $professional, Permission $ability): void
    {
        if ($ability->allows($user)) {
            return;
        }

        $own = $ability->own();

        if ($own !== null && $own->allows($user) && $user->professional?->is($professional)) {
            return;
        }

        abort(403);
    }

    private function assertValidWindow(Professional $professional, Carbon $start, Carbon $end): void
    {
        $this->assertWindowSpan($professional, $start, $end);

        $overlap = AvailabilityWindow::query()
            ->forProfessional($professional)
            ->overlapping($start, $end)
            ->orderBy('starts_at')
            ->first();

        if ($overlap instanceof AvailabilityWindow) {
            throw ValidationException::withMessages([
                'starts_at' => sprintf(
                    'La franja %s–%s del %s se solapa con la ya cargada %s–%s del %s.',
                    $start->format('H:i'),
                    $end->format('H:i'),
                    $start->format('d/m/Y'),
                    $overlap->starts_at->format('H:i'),
                    $overlap->ends_at->format('H:i'),
                    $overlap->starts_at->format('d/m/Y'),
                ),
            ]);
        }
    }

    private function assertWindowSpan(Professional $professional, Carbon $start, Carbon $end): void
    {
        if (! $end->gt($start)) {
            throw ValidationException::withMessages([
                'starts_at' => sprintf(
                    'La franja del %s tiene que terminar después de las %s.',
                    $start->format('d/m/Y'),
                    $start->format('H:i'),
                ),
            ]);
        }

        $minutes = (int) $start->diffInMinutes($end, false);

        app(ClinicScheduleService::class)->assertWindow($start, $end);

        if (app(WeeklyScheduleService::class)->isOffDay($professional, $start)) {
            throw ValidationException::withMessages([
                'starts_at' => 'El profesional no atiende el '.$start->format('d/m/Y').'. No se pueden cargar sobreturnos ese día.',
            ]);
        }

        if ($minutes < (int) $professional->slot_duration_minutes) {
            throw ValidationException::withMessages([
                'ends_at' => sprintf(
                    'La franja %s–%s del %s dura %d min y cada turno es de %d min.',
                    $start->format('H:i'),
                    $end->format('H:i'),
                    $start->format('d/m/Y'),
                    $minutes,
                    (int) $professional->slot_duration_minutes,
                ),
            ]);
        }
    }
}
