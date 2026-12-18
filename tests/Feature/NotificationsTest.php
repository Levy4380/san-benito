<?php

namespace Tests\Feature;

use App\Enums\NotificationType;
use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\NotificationSetting;
use App\Models\Surgery;
use App\Models\User;
use App\Notifications\AccountInvitation;
use App\Notifications\AppointmentConfirmed;
use App\Notifications\SurgeryApproved;
use App\Notifications\SurgeryRequested;
use App\Services\NotificationPreferences;
use App\Services\SurgeryService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d110: notification mails (surgery requested/approved, appointment confirmed), global and personal switches. */
class NotificationsTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 10:30:00'));
    }

    private function bookAsPatient(): Appointment
    {
        $professional = $this->makeProfessional();
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 09:00:00',
            'ends_at' => '2026-10-09 10:00:00',
        ]);
        $patient = $this->makePatient();

        $this->actingAs($patient->user)->post('/appointments', [
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 09:00:00',
            'specialty_id' => $professional->specialties()->first()->id,
        ]);

        return Appointment::query()->where('patient_id', $patient->id)->firstOrFail();
    }

    public function test_notifications_are_queued_and_account_mails_stay_queued_too(): void
    {
        $this->assertInstanceOf(ShouldQueue::class, new SurgeryRequested(Surgery::factory()->make()));
        $this->assertInstanceOf(ShouldQueue::class, new SurgeryApproved(Surgery::factory()->make()));
        $this->assertInstanceOf(ShouldQueue::class, new AppointmentConfirmed(Appointment::factory()->make()));
        $this->assertInstanceOf(ShouldQueue::class, new AccountInvitation('token'));
    }

    public function test_booking_confirms_the_appointment_to_the_patient(): void
    {
        Notification::fake();

        $appointment = $this->bookAsPatient();

        Notification::assertSentTo($appointment->patient->user, AppointmentConfirmed::class);
    }

    public function test_confirmation_goes_to_the_email_of_a_patient_without_account(): void
    {
        Notification::fake();

        $professional = $this->makeProfessional();
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-09 09:00:00',
            'ends_at' => '2026-10-09 10:00:00',
        ]);
        $patient = $this->makePatient();
        $patient->update(['user_id' => null, 'email' => 'sin-cuenta@example.com']);

        $this->actingAs($this->makeAdmin())->post('/appointments', [
            'professional_id' => $professional->id,
            'patient_id' => $patient->id,
            'starts_at' => '2026-10-09 09:00:00',
            'specialty_id' => $professional->specialties()->first()->id,
        ]);

        Notification::assertSentOnDemand(AppointmentConfirmed::class, fn ($notification, $channels, $notifiable) => $notifiable->routes['mail'] === 'sin-cuenta@example.com');
    }

    public function test_professional_request_warns_every_superadmin_but_a_staff_request_does_not(): void
    {
        Notification::fake();

        $first = $this->makeSuperAdmin();
        $second = $this->makeSuperAdmin();
        $admin = $this->makeAdmin();
        $professional = $this->makeProfessional();
        $patient = $this->makePatient();
        $service = app(SurgeryService::class);

        $service->request($admin, $patient->id, $professional->id, null, 'Artroscopia');
        Notification::assertNothingSent();

        $surgery = $service->request($professional->user, $patient->id, $professional->id, null, 'Artroscopia');

        Notification::assertSentTo([$first, $second], SurgeryRequested::class, fn (SurgeryRequested $notification) => $notification->surgery->is($surgery));
        Notification::assertNotSentTo([$admin, $professional->user], SurgeryRequested::class);
    }

    public function test_approving_a_surgery_warns_its_professional(): void
    {
        Notification::fake();

        $professional = $this->makeProfessional();
        $surgery = Surgery::factory()->requested()->create(['professional_id' => $professional->id]);

        $this->actingAs($this->makeAdmin())->post('/admin/cirugias/'.$surgery->id.'/aprobar');

        Notification::assertSentTo($professional->user, SurgeryApproved::class);
    }

    public function test_a_particular_surgery_born_approved_does_not_send_the_approved_mail(): void
    {
        Notification::fake();

        $professional = $this->makeProfessional();
        $patient = $this->makePatient();
        $service = app(SurgeryService::class);

        /* Particular nace «A programar»: there is no Solicitada → A programar change, so no mail to the professional. */
        $service->request($professional->user, $patient->id, $professional->id, null, 'Artroscopia');
        $service->request($this->makeAdmin(), $patient->id, $professional->id, null, 'Artroscopia');

        Notification::assertNotSentTo($professional->user, SurgeryApproved::class);
    }

    public function test_a_notification_is_sent_only_when_on_globally_and_for_the_recipient(): void
    {
        $patient = $this->makePatient();
        $appointment = Appointment::factory()->create(['patient_id' => $patient->id]);
        $notification = new AppointmentConfirmed($appointment);

        $this->assertSame(['mail'], $notification->via($patient->user));

        $patient->user->update(['notifications_enabled' => false]);
        $this->assertSame([], $notification->via($patient->user->fresh()));

        $patient->user->update(['notifications_enabled' => true]);
        app(NotificationPreferences::class)->setGlobal(NotificationType::AppointmentConfirmed, false);
        $this->assertSame([], $notification->via($patient->user->fresh()));

        /* The switch of another notification does not affect this one. */
        app(NotificationPreferences::class)->setGlobal(NotificationType::AppointmentConfirmed, true);
        app(NotificationPreferences::class)->setGlobal(NotificationType::SurgeryApproved, false);
        $this->assertSame(['mail'], $notification->via($patient->user->fresh()));
    }

    public function test_account_mails_ignore_both_switches(): void
    {
        foreach (NotificationType::cases() as $type) {
            app(NotificationPreferences::class)->setGlobal($type, false);
        }
        $user = User::factory()->create(['notifications_enabled' => false]);

        $this->assertSame(['mail'], (new AccountInvitation('token'))->via($user));
    }

    public function test_superadmin_sees_and_changes_the_global_switches(): void
    {
        $this->actingAs($this->makeSuperAdmin())
            ->get('/admin/configuracion/notificaciones')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Notifications')
                ->has('notifications', 5)
                ->where('notifications.0.type', 'surgery_requested')
                ->where('notifications.0.enabled', true));

        $this->actingAs($this->makeSuperAdmin())
            ->patch('/admin/configuracion/notificaciones', ['type' => 'surgery_requested', 'enabled' => false])
            ->assertRedirect();

        $this->assertFalse(NotificationSetting::query()->where('type', 'surgery_requested')->value('enabled'));
        $this->assertFalse(app(NotificationPreferences::class)->enabledGlobally(NotificationType::SurgeryRequested));
        $this->assertTrue(app(NotificationPreferences::class)->enabledGlobally(NotificationType::SurgeryApproved));
    }

    public function test_the_settings_hub_lists_notifications_for_superadmin_only(): void
    {
        $this->actingAs($this->makeSuperAdmin())
            ->get('/admin/configuracion')
            ->assertInertia(fn ($page) => $page->where('overview.notifications.total', 3)->where('overview.notifications.enabled', 3));

        app(NotificationPreferences::class)->setGlobal(NotificationType::SurgeryApproved, false);

        $this->actingAs($this->makeSuperAdmin())
            ->get('/admin/configuracion')
            ->assertInertia(fn ($page) => $page->where('overview.notifications.enabled', 2));
    }

    public function test_only_superadmin_manages_the_global_switches(): void
    {
        foreach ([$this->makeAdmin(), $this->makeProfessional()->user, $this->makePatient()->user] as $user) {
            $this->actingAs($user)->get('/admin/configuracion/notificaciones')->assertRedirect();
            $this->actingAs($user)
                ->patch('/admin/configuracion/notificaciones', ['type' => 'surgery_requested', 'enabled' => false])
                ->assertRedirect();
        }

        $this->assertDatabaseCount('notification_settings', 0);
    }

    public function test_the_global_switch_rejects_an_unknown_type(): void
    {
        $this->actingAs($this->makeSuperAdmin())
            ->patch('/admin/configuracion/notificaciones', ['type' => 'password_reset', 'enabled' => false])
            ->assertSessionHasErrors('type');
    }

    public function test_every_user_can_change_their_own_preference_from_the_profile(): void
    {
        foreach ([$this->makeSuperAdmin(), $this->makeAdmin(), $this->makeProfessional()->user, $this->makePatient()->user] as $user) {
            $this->actingAs($user)
                ->get('/settings/profile')
                ->assertInertia(fn ($page) => $page->where('notificationsEnabled', true));

            $this->actingAs($user)->patch('/settings/notifications', ['enabled' => false])->assertRedirect();
            $this->assertFalse($user->fresh()->notifications_enabled);

            $this->actingAs($user)
                ->get('/settings/profile')
                ->assertInertia(fn ($page) => $page->where('notificationsEnabled', false));

            $this->actingAs($user)->patch('/settings/notifications', ['enabled' => true])->assertRedirect();
            $this->assertTrue($user->fresh()->notifications_enabled);
        }
    }

    public function test_the_personal_preference_needs_a_boolean(): void
    {
        $this->actingAs($this->makePatient()->user)
            ->patch('/settings/notifications', [])
            ->assertSessionHasErrors('enabled');
    }
}
