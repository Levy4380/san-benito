<?php

namespace Tests\Feature;

use App\Enums\NotificationType;
use App\Models\Appointment;
use App\Models\Surgery;
use App\Notifications\AppointmentReminder;
use App\Notifications\SurgeryReminder;
use App\Services\NotificationPreferences;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d111: reminder mails for appointments and scheduled surgeries of the next 24 hours, queued hourly at the configured hours. */
class RemindersTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 09:00:00'));
    }

    private function appointmentIn(int $hours, array $patientUser = []): Appointment
    {
        $patient = $this->makePatient($patientUser);
        $start = now()->addHours($hours);

        return Appointment::factory()->create([
            'patient_id' => $patient->id,
            'starts_at' => $start,
            'ends_at' => $start->copy()->addMinutes(20),
        ]);
    }

    public function test_reminders_are_queued_notifications_scheduled_every_hour_with_retries(): void
    {
        $this->assertInstanceOf(ShouldQueue::class, new AppointmentReminder(Appointment::factory()->make()));
        $this->assertInstanceOf(ShouldQueue::class, new SurgeryReminder(Surgery::factory()->make()));
        $this->assertSame(3, (new AppointmentReminder(Appointment::factory()->make()))->tries);
        $this->assertSame([60, 300], (new AppointmentReminder(Appointment::factory()->make()))->backoff());

        $event = collect(app(\Illuminate\Console\Scheduling\Schedule::class)->events())
            ->first(fn ($e) => str_contains($e->command, 'reminders:send'));

        $this->assertNotNull($event);
        $this->assertSame('0 * * * *', $event->expression);
    }

    public function test_it_reminds_the_patient_of_an_appointment_in_the_next_24_hours_once(): void
    {
        Notification::fake();
        $soon = $this->appointmentIn(5);
        $later = $this->appointmentIn(30);
        $past = $this->appointmentIn(-2);

        $this->artisan('reminders:send')->assertSuccessful();

        Notification::assertSentTo($soon->patient->user, AppointmentReminder::class);
        Notification::assertNotSentTo($later->patient->user, AppointmentReminder::class);
        Notification::assertNotSentTo($past->patient->user, AppointmentReminder::class);
        $this->assertNotNull($soon->fresh()->reminder_sent_at);
        $this->assertNull($later->fresh()->reminder_sent_at);

        /* Next configured hour (15:00): the same appointment is not reminded again. */
        app(NotificationPreferences::class)->setReminderHours([9, 15]);
        $this->travelTo(now()->addHours(6));
        $this->artisan('reminders:send')->assertSuccessful();
        Notification::assertSentToTimes($soon->patient->user, AppointmentReminder::class, 1);

        /* The 30-hour appointment is now within 24 hours: it is reminded at this hour. */
        Notification::assertSentTo($later->patient->user, AppointmentReminder::class);
    }

    public function test_it_reminds_the_patient_of_a_scheduled_surgery_only(): void
    {
        Notification::fake();
        $patient = $this->makePatient();
        $start = now()->addHours(10);
        $scheduled = Surgery::factory()->scheduled($start)->create(['patient_id' => $patient->id, 'process' => 'Cirugía']);
        $toSchedule = Surgery::factory()->toSchedule()->create(['patient_id' => $patient->id]);

        $this->artisan('reminders:send')->assertSuccessful();
        $this->artisan('reminders:send')->assertSuccessful();

        Notification::assertSentToTimes($patient->user, SurgeryReminder::class, 1);
        $this->assertNotNull($scheduled->fresh()->reminder_sent_at);
        $this->assertNull($toSchedule->fresh()->reminder_sent_at);
    }

    public function test_a_patient_without_account_gets_it_at_the_email_of_the_ficha(): void
    {
        Notification::fake();
        $appointment = $this->appointmentIn(3);
        $appointment->patient->update(['user_id' => null, 'email' => 'paciente@example.test']);

        $this->artisan('reminders:send')->assertSuccessful();

        Notification::assertSentOnDemand(AppointmentReminder::class, fn ($n, $channels, $notifiable) => $notifiable->routes['mail'] === 'paciente@example.test');
    }

    public function test_a_patient_with_neither_account_nor_email_is_not_marked(): void
    {
        Notification::fake();
        $appointment = $this->appointmentIn(3);
        $appointment->patient->update(['user_id' => null, 'email' => null]);

        $this->artisan('reminders:send')->assertSuccessful();

        Notification::assertNothingSent();
    }

    public function test_rescheduling_resets_the_reminder(): void
    {
        Notification::fake();
        $appointment = $this->appointmentIn(3);
        $this->artisan('reminders:send');
        $this->assertNotNull($appointment->fresh()->reminder_sent_at);

        $appointment->update(['starts_at' => now()->addHours(8), 'ends_at' => now()->addHours(8)->addMinutes(20)]);

        $this->assertNull($appointment->fresh()->reminder_sent_at);
        $this->artisan('reminders:send');
        Notification::assertSentToTimes($appointment->patient->user, AppointmentReminder::class, 2);
    }

    public function test_global_switch_off_sends_nothing_and_keeps_the_reminder_pending(): void
    {
        Notification::fake();
        app(NotificationPreferences::class)->setGlobal(NotificationType::AppointmentReminder, false);
        $appointment = $this->appointmentIn(3);

        $this->artisan('reminders:send')->assertSuccessful();

        Notification::assertNothingSent();
        $this->assertNull($appointment->fresh()->reminder_sent_at);
    }

    public function test_personal_switch_off_means_the_mail_is_not_sent(): void
    {
        $appointment = $this->appointmentIn(3, ['notifications_enabled' => false]);

        $this->assertSame([], (new AppointmentReminder($appointment))->via($appointment->patient->user));
    }

    public function test_it_only_acts_at_the_configured_hours(): void
    {
        Notification::fake();
        $appointment = $this->appointmentIn(3);

        $this->travelTo(Carbon::parse('2026-10-07 10:00:00'));
        $this->artisan('reminders:send')->assertSuccessful();
        Notification::assertNothingSent();
        $this->assertNull($appointment->fresh()->reminder_sent_at);

        app(NotificationPreferences::class)->setReminderHours([10, 17]);
        $this->artisan('reminders:send')->assertSuccessful();
        Notification::assertSentTo($appointment->patient->user, AppointmentReminder::class);
    }

    public function test_force_ignores_the_configured_hours(): void
    {
        Notification::fake();
        $appointment = $this->appointmentIn(3);
        $this->travelTo(Carbon::parse('2026-10-07 04:00:00'));

        $this->artisan('reminders:send --force')->assertSuccessful();

        Notification::assertSentTo($appointment->patient->user, AppointmentReminder::class);
    }

    public function test_superadmin_sets_the_reminder_hours(): void
    {
        $this->assertSame([9], app(NotificationPreferences::class)->reminderHours());

        $this->actingAs($this->makeSuperAdmin())
            ->patch('/admin/configuracion/notificaciones/horarios', ['hours' => [17, 9, 15]])
            ->assertRedirect();

        $this->assertSame([9, 15, 17], app(NotificationPreferences::class)->reminderHours());
        $this->actingAs($this->makeSuperAdmin())
            ->get('/admin/configuracion/notificaciones')
            ->assertInertia(fn ($page) => $page->where('reminderHours', [9, 15, 17]));

        foreach ([[], [24], [-1], [9, 9], ['x']] as $invalid) {
            $this->actingAs($this->makeSuperAdmin())
                ->patch('/admin/configuracion/notificaciones/horarios', ['hours' => $invalid])
                ->assertSessionHasErrors();
        }

        $this->actingAs($this->makeAdmin())
            ->patch('/admin/configuracion/notificaciones/horarios', ['hours' => [8]]);
        $this->assertSame([9, 15, 17], app(NotificationPreferences::class)->reminderHours());
    }
}
