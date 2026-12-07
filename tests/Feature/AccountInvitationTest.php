<?php

namespace Tests\Feature;

use App\Models\Patient;
use App\Models\Specialty;
use App\Models\User;
use App\Notifications\AccountInvitation;
use App\Services\AccountInvitationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d88: staff creates accounts without password; the person gets a one-use, expiring link to create it. */
class AccountInvitationTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    private string $clave;

    private string $otraClave;

    protected function setUp(): void
    {
        parent::setUp();
        /* Random per run: no literal passwords in the repo (secret scanners). */
        $this->clave = 'Aa1-'.Str::random(20);
        $this->otraClave = 'Bb2-'.Str::random(20);
        $this->seedCatalog();
    }

    private function patientPayload(array $overrides = []): array
    {
        return array_merge([
            'with_account' => true,
            'name' => 'Nora Paciente',
            'email' => 'nora@example.com',
            'dni' => '40111222',
            'birth_date' => '1995-04-10',
            'address' => 'Av. Siempre Viva 742',
        ], $overrides);
    }

    /** @return array{0: User, 1: string} */
    private function pendingUser(string $email = 'pendiente@example.com'): array
    {
        Notification::fake();

        $user = User::factory()->create(['email' => $email, 'password' => null]);
        $user->assignRole('patient');
        app(AccountInvitationService::class)->invite($user);

        $token = null;
        Notification::assertSentTo($user, AccountInvitation::class, function (AccountInvitation $notification) use (&$token): bool {
            $token = $notification->token;

            return true;
        });

        return [$user, $token];
    }

    public function test_admin_creates_a_patient_account_without_password_and_it_is_invited(): void
    {
        Notification::fake();

        $this->actingAs($this->makeAdmin())
            ->post('/patients', $this->patientPayload(['password' => $this->otraClave]))
            ->assertRedirect('/admin/pacientes');

        $user = User::query()->where('email', 'nora@example.com')->firstOrFail();
        $this->assertNull($user->password);
        $this->assertTrue($user->isPendingInvitation());
        $this->assertNotNull($user->invitation_sent_at);
        $this->assertTrue($user->hasRole('patient'));
        $this->assertSame($user->id, Patient::query()->where('dni', '40111222')->firstOrFail()->user_id);
        Notification::assertSentTo($user, AccountInvitation::class);
    }

    public function test_admin_creates_a_professional_account_without_password_and_it_is_invited(): void
    {
        Notification::fake();

        $this->actingAs($this->makeAdmin())
            ->post('/professionals', [
                'with_account' => true,
                'name' => 'Gagna Evangelina',
                'email' => 'gagna@example.com',
                'dni' => '30111222',
                'gender' => 'female',
                'degree' => 'licentiate',
                'license_number' => 'MP-2234',
                'specialty_ids' => [Specialty::query()->firstOrFail()->id],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect('/admin/profesionales');

        $user = User::query()->where('email', 'gagna@example.com')->firstOrFail();
        $this->assertNull($user->password);
        $this->assertTrue($user->hasRole('professional'));
        Notification::assertSentTo($user, AccountInvitation::class);
    }

    public function test_professional_without_account_sends_no_invitation(): void
    {
        Notification::fake();

        $this->actingAs($this->makeAdmin())
            ->post('/professionals', [
                'with_account' => false,
                'name' => 'Sin Cuenta',
                'dni' => '30111333',
                'gender' => 'male',
                'degree' => 'doctor',
                'license_number' => 'MP-9999',
                'specialty_ids' => [Specialty::query()->firstOrFail()->id],
            ])
            ->assertRedirect('/admin/profesionales');

        Notification::assertNothingSent();
    }

    public function test_super_admin_creates_an_admin_without_password_and_it_is_invited(): void
    {
        Notification::fake();

        $this->actingAs($this->makeSuperAdmin())
            ->post('/admins', ['name' => 'Nuevo Admin', 'email' => 'nuevo.admin@example.com', 'role' => 'admin', 'password' => $this->otraClave])
            ->assertRedirect('/admin/administradores');

        $user = User::query()->where('email', 'nuevo.admin@example.com')->firstOrFail();
        $this->assertNull($user->password);
        $this->assertTrue($user->hasRole('admin'));
        Notification::assertSentTo($user, AccountInvitation::class);
    }

    public function test_the_invitation_mail_links_to_the_create_password_page(): void
    {
        [$user, $token] = $this->pendingUser();

        $mail = (new AccountInvitation($token))->toMail($user);

        $this->assertStringContainsString('/crear-contrasena/'.$token, $mail->actionUrl);
        $this->assertStringContainsString('email=pendiente%40example.com', $mail->actionUrl);
    }

    public function test_the_invitation_mail_is_worded_for_a_patient(): void
    {
        [$user, $token] = $this->pendingUser();

        $mail = (new AccountInvitation($token))->toMail($user);

        $this->assertSame('Tu cuenta en el portal de pacientes del Sanatorio San Benito', $mail->subject);
        $this->assertSame("¡Hola, {$user->name}!", $mail->greeting);
        $this->assertStringContainsString('portal de pacientes', $mail->introLines[0]);
        $this->assertStringContainsString('reprogramar', $mail->introLines[1]);
        $this->assertStringContainsString('7 días', $mail->outroLines[0]);
        $this->assertStringContainsString('una sola vez', $mail->outroLines[0]);
    }

    public function test_the_invitation_mail_is_worded_for_a_professional_with_their_title(): void
    {
        Notification::fake();

        $professional = $this->makeProfessional(
            ['email' => 'doctora@example.com', 'password' => null],
            ['name' => 'Ana Gómez', 'gender' => 'female', 'degree' => 'doctor'],
        );
        $user = $professional->user;

        $mail = (new AccountInvitation(Str::random(40)))->toMail($user);

        $this->assertSame('Tu cuenta en el portal de profesionales del Sanatorio San Benito', $mail->subject);
        $this->assertSame('¡Hola, Dra. Ana Gómez!', $mail->greeting);
        $this->assertStringContainsString('portal de profesionales', $mail->introLines[0]);
        $this->assertStringContainsString('agenda', $mail->introLines[1]);
    }

    public function test_the_mail_layout_has_the_logo_the_blue_button_and_spanish_texts(): void
    {
        [$user, $token] = $this->pendingUser();

        $html = (string) (new AccountInvitation($token))->toMail($user)->render();

        $this->assertStringContainsString('images/san-benito-logo-mail.png', $html);
        $this->assertStringContainsString('#0f55b4', $html);
        $this->assertStringContainsString('Crear mi contraseña', $html);
        $this->assertStringContainsString('Todos los derechos reservados', $html);
        $this->assertStringNotContainsString('All rights reserved', $html);
    }

    public function test_the_password_reset_mail_is_in_spanish(): void
    {
        $user = User::factory()->create();

        $mail = (new \Illuminate\Auth\Notifications\ResetPassword(Str::random(40)))->toMail($user);
        $html = (string) $mail->render();

        $this->assertSame('Recuperar contraseña', $mail->subject);
        $this->assertStringContainsString('¡Hola!', $html);
        $this->assertStringContainsString('vence en 60 minutos', $html);
        $this->assertStringNotContainsString('Reset Password', $html);
        $this->assertStringNotContainsString('Regards', $html);
    }

    public function test_an_account_without_password_cannot_log_in(): void
    {
        $user = User::factory()->create(['email' => 'sinclave@example.com', 'password' => null]);
        $user->assignRole('patient');

        foreach ([$this->clave, $this->otraClave] as $attempt) {
            $this->post('/login', ['email' => 'sinclave@example.com', 'password' => $attempt])
                ->assertSessionHasErrors('email');
        }

        /* An empty password is rejected by validation before reaching the guard. */
        $this->post('/login', ['email' => 'sinclave@example.com', 'password' => ''])
            ->assertSessionHasErrors('password');

        $this->assertGuest();
    }

    public function test_the_link_creates_the_password_and_signs_the_person_in(): void
    {
        [$user, $token] = $this->pendingUser();

        $this->get('/crear-contrasena/'.$token.'?email='.urlencode($user->email))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('auth/create-password')->where('valid', true));

        $this->post('/crear-contrasena', [
            'token' => $token,
            'email' => $user->email,
            'password' => $this->clave,
            'password_confirmation' => $this->clave,
        ])->assertRedirect();

        $this->assertAuthenticatedAs($user->refresh());
        $this->assertFalse($user->isPendingInvitation());
        $this->assertNotNull($user->email_verified_at);
    }

    public function test_the_link_works_only_once(): void
    {
        [$user, $token] = $this->pendingUser();
        $payload = [
            'token' => $token,
            'email' => $user->email,
            'password' => $this->clave,
            'password_confirmation' => $this->clave,
        ];

        $this->post('/crear-contrasena', $payload)->assertRedirect();
        $this->post('/logout');

        $this->post('/crear-contrasena', array_merge($payload, ['password' => $this->otraClave, 'password_confirmation' => $this->otraClave]))
            ->assertSessionHasErrors('email');

        $this->get('/crear-contrasena/'.$token.'?email='.urlencode($user->email))
            ->assertInertia(fn ($page) => $page->where('valid', false));
    }

    public function test_an_expired_link_is_rejected(): void
    {
        [$user, $token] = $this->pendingUser();

        $this->travel(config('auth.passwords.invitations.expire') + 1)->minutes();

        $this->get('/crear-contrasena/'.$token.'?email='.urlencode($user->email))
            ->assertInertia(fn ($page) => $page->where('valid', false));

        $this->post('/crear-contrasena', [
            'token' => $token,
            'email' => $user->email,
            'password' => $this->clave,
            'password_confirmation' => $this->clave,
        ])->assertSessionHasErrors('email');

        $this->assertTrue($user->refresh()->isPendingInvitation());
    }

    public function test_a_wrong_token_is_rejected(): void
    {
        [$user] = $this->pendingUser();

        $this->post('/crear-contrasena', [
            'token' => 'no-es-el-token',
            'email' => $user->email,
            'password' => $this->clave,
            'password_confirmation' => $this->clave,
        ])->assertSessionHasErrors('email');

        $this->assertTrue($user->refresh()->isPendingInvitation());
    }

    public function test_the_link_cannot_change_the_password_of_an_account_that_already_has_one(): void
    {
        $user = User::factory()->create(['email' => 'activo@example.com']);
        $token = app('auth.password')->broker(AccountInvitationService::BROKER)->createToken($user);

        $this->post('/crear-contrasena', [
            'token' => $token,
            'email' => $user->email,
            'password' => $this->clave,
            'password_confirmation' => $this->clave,
        ])->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_resending_replaces_the_previous_link(): void
    {
        [$user, $first] = $this->pendingUser();

        $this->actingAs($this->makeAdmin())
            ->post('/patients/'.$this->patientFor($user)->id.'/invitation')
            ->assertSessionHas('toast.variant', 'ok');

        $second = null;
        Notification::assertSentToTimes($user, AccountInvitation::class, 2);
        Notification::assertSentTo($user, AccountInvitation::class, function (AccountInvitation $notification) use (&$second, $first): bool {
            if ($notification->token !== $first) {
                $second = $notification->token;
            }

            return true;
        });

        $service = app(AccountInvitationService::class);
        $this->assertFalse($service->tokenIsValid($user, $first));
        $this->assertTrue($service->tokenIsValid($user, $second));
    }

    public function test_admin_resends_to_patients_and_professionals_but_not_to_other_admins(): void
    {
        Notification::fake();

        $patient = $this->patientFor(User::factory()->create(['password' => null]));
        $professional = $this->makeProfessional(['password' => null]);
        $otherAdmin = $this->makeAdmin(['password' => null]);
        $admin = $this->makeAdmin();

        $this->actingAs($admin)->post('/patients/'.$patient->id.'/invitation')->assertSessionHas('toast.variant', 'ok');
        $this->actingAs($admin)->post('/professionals/'.$professional->id.'/invitation')->assertSessionHas('toast.variant', 'ok');
        /* d88: a rejected request is redirected home (RejectedRequestHandler), nothing is sent. */
        $this->actingAs($admin)->post('/admins/'.$otherAdmin->id.'/invitation')->assertRedirect();
        Notification::assertNotSentTo($otherAdmin, AccountInvitation::class);

        $this->actingAs($this->makeSuperAdmin())->post('/admins/'.$otherAdmin->id.'/invitation')->assertSessionHas('toast.variant', 'ok');

        Notification::assertSentTo($patient->user, AccountInvitation::class);
        Notification::assertSentTo($professional->user, AccountInvitation::class);
        Notification::assertSentTo($otherAdmin, AccountInvitation::class);
    }

    public function test_patients_and_professionals_cannot_resend_invitations(): void
    {
        $target = $this->patientFor(User::factory()->create(['password' => null]));

        Notification::fake();

        $this->actingAs($this->makePatient()->user)->post('/patients/'.$target->id.'/invitation')->assertRedirect();
        $this->actingAs($this->makeProfessional()->user)->post('/patients/'.$target->id.'/invitation')->assertRedirect();

        Notification::assertNothingSent();
    }

    public function test_resending_to_an_account_with_password_sends_nothing(): void
    {
        Notification::fake();
        $patient = $this->makePatient();

        $this->actingAs($this->makeAdmin())
            ->post('/patients/'.$patient->id.'/invitation')
            ->assertSessionHas('toast.variant', 'info');

        Notification::assertNothingSent();
    }

    public function test_forgot_password_on_a_pending_account_sends_a_fresh_invitation(): void
    {
        [$user] = $this->pendingUser();

        $this->post('/forgot-password', ['email' => $user->email])->assertSessionHasNoErrors();

        Notification::assertSentToTimes($user, AccountInvitation::class, 2);
    }

    public function test_the_patient_ficha_exposes_the_pending_state_to_staff(): void
    {
        $patient = $this->patientFor(User::factory()->create(['password' => null]));

        $this->actingAs($this->makeAdmin())
            ->getJson('/patients/'.$patient->id)
            ->assertOk()
            ->assertJsonPath('patient.user.invitation_pending', true)
            ->assertJsonPath('canInvite', true);
    }

    public function test_self_registration_still_takes_a_password(): void
    {
        $this->post('/register', [
            'name' => 'Paciente Propio',
            'email' => 'propio@example.com',
            'password' => $this->clave,
            'password_confirmation' => $this->clave,
            'dni' => '41000111',
            'birth_date' => '1990-01-01',
            'address' => 'Calle 1',
        ])->assertSessionHasNoErrors();

        $user = User::query()->where('email', 'propio@example.com')->firstOrFail();
        $this->assertFalse($user->isPendingInvitation());
        $this->assertAuthenticatedAs($user);
    }

    private function patientFor(User $user): Patient
    {
        $user->assignRole('patient');

        return Patient::factory()->create(['user_id' => $user->id, 'email' => $user->email]);
    }
}
