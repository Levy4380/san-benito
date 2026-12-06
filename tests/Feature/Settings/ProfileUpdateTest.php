<?php

namespace Tests\Feature\Settings;

use App\Enums\Permission;
use App\Models\HealthInsurance;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

class ProfileUpdateTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    public function test_profile_page_is_displayed()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->get('/settings/profile');

        $response->assertOk();
    }

    public function test_professional_profile_embeds_agenda_settings_and_old_route_redirects(): void
    {
        $this->seedCatalog();
        $professional = $this->makeProfessional(['email' => 'doc.profile@example.com'], [
            'slot_duration_minutes' => 25,
        ]);

        $this->actingAs($professional->user)
            ->get('/settings/profile')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Settings/Profile')
                ->where('slot_duration_minutes', 25));

        $this->actingAs($professional->user)
            ->get('/profesional/configuracion/agenda')
            ->assertRedirect('/settings/profile');

        $this->actingAs($professional->user)
            ->from('/settings/profile')
            ->patch('/agenda/settings', ['slot_duration_minutes' => 40])
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/profile');

        $this->assertSame(40, $professional->fresh()->slot_duration_minutes);
    }

    public function test_non_professional_profile_omits_agenda_settings(): void
    {
        $this->seedCatalog();
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->get('/settings/profile')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Settings/Profile')
                ->where('slot_duration_minutes', null));
    }

    public function test_profile_information_can_be_updated()
    {
        $this->seedCatalog();
        $user = $this->makeAdmin();

        $response = $this
            ->actingAs($user)
            ->patch('/settings/profile', [
                'name' => 'Test User',
                'email' => 'test@example.com',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/profile');

        $user->refresh();

        $this->assertSame('Test User', $user->name);
        $this->assertSame('test@example.com', $user->email);
        $this->assertNull($user->email_verified_at);
    }

    public function test_email_verification_status_is_unchanged_when_the_email_address_is_unchanged()
    {
        $this->seedCatalog();
        $user = $this->makeAdmin();

        $response = $this
            ->actingAs($user)
            ->patch('/settings/profile', [
                'name' => 'Test User',
                'email' => $user->email,
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/profile');

        $this->assertNotNull($user->refresh()->email_verified_at);
    }

    public function test_profile_permissions_by_role(): void
    {
        $this->seedCatalog();

        $this->assertSame(
            ['own.profile.basic.update'],
            array_values(array_filter(Permission::namesForRole('patient'), fn (string $name): bool => str_contains($name, 'profile.'))),
        );
        $this->assertSame(
            ['own.profile.basic.update'],
            array_values(array_filter(Permission::namesForRole('professional'), fn (string $name): bool => str_contains($name, 'profile.'))),
        );

        foreach (['admin', 'super_admin'] as $role) {
            $names = Permission::namesForRole($role);
            $this->assertContains('profile.basic.update', $names);
            $this->assertContains('profile.sensitive.update', $names);
            $this->assertNotContains('own.profile.basic.update', $names);
        }

        foreach (Permission::roles() as $role) {
            $this->assertNotContains('own.profile.sensitive.update', Permission::namesForRole($role));
        }

        $this->assertContains('own.profile.sensitive.update', Permission::names());
    }

    public function test_profile_page_tells_what_each_role_can_edit(): void
    {
        $this->seedCatalog();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);
        $patient = $this->makePatient([], [
            'dni' => '30111222',
            'address' => 'Mitre 100',
            'health_insurance_id' => $osde->id,
            'affiliate_number' => 'A-1',
        ]);

        $this->actingAs($patient->user)
            ->get('/settings/profile')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Settings/Profile')
                ->where('canEditBasic', true)
                ->where('canEditSensitive', false)
                ->where('patient.dni', '30111222')
                ->where('patient.health_insurance_id', $osde->id)
                ->where('patient.affiliate_number', 'A-1')
                ->where('professional', null)
                ->has('healthInsurances', 1));

        $professional = $this->makeProfessional([], ['dni' => '27000111', 'license_number' => 'MP 1']);

        $this->actingAs($professional->user)
            ->get('/settings/profile')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('canEditBasic', true)
                ->where('canEditSensitive', false)
                ->where('professional.dni', '27000111')
                ->where('professional.license_number', 'MP 1')
                ->where('patient', null));

        $this->actingAs($this->makeAdmin())
            ->get('/settings/profile')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('canEditBasic', true)
                ->where('canEditSensitive', true)
                ->where('patient', null)
                ->where('professional', null));
    }

    public function test_patient_updates_basic_data_including_obra_social(): void
    {
        $this->seedCatalog();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);
        $patient = $this->makePatient(['email' => 'pac@example.com'], ['dni' => '30111222', 'address' => 'Vieja 1']);

        $this->actingAs($patient->user)
            ->from('/settings/profile')
            ->patch('/settings/profile', [
                'name' => 'Paciente Nuevo',
                'email' => 'pac@example.com',
                'phone' => '2920 111222',
                'birth_date' => '1988-02-03',
                'address' => 'Nueva 2',
                'health_insurance_id' => $osde->id,
                'affiliate_number' => 'CRED-9',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/profile');

        $patient->refresh();
        $this->assertSame('Paciente Nuevo', $patient->name);
        $this->assertSame('2920 111222', $patient->phone);
        $this->assertSame('1988-02-03', $patient->birth_date->format('Y-m-d'));
        $this->assertSame('Nueva 2', $patient->address);
        $this->assertSame($osde->id, $patient->health_insurance_id);
        $this->assertSame('CRED-9', $patient->affiliate_number);
        $this->assertSame('30111222', $patient->dni);
    }

    public function test_patient_with_obra_social_needs_the_affiliate_number_and_particular_drops_it(): void
    {
        $this->seedCatalog();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);
        $patient = $this->makePatient([], ['address' => 'Mitre 1', 'health_insurance_id' => $osde->id, 'affiliate_number' => 'A-1']);
        $payload = [
            'name' => $patient->user->name,
            'email' => $patient->user->email,
            'birth_date' => '1990-01-01',
            'address' => 'Mitre 1',
        ];

        $this->actingAs($patient->user)
            ->from('/settings/profile')
            ->patch('/settings/profile', [...$payload, 'health_insurance_id' => $osde->id, 'affiliate_number' => ''])
            ->assertSessionHasErrors('affiliate_number');

        $this->actingAs($patient->user)
            ->from('/settings/profile')
            ->patch('/settings/profile', [...$payload, 'health_insurance_id' => '', 'affiliate_number' => 'A-1'])
            ->assertSessionHasNoErrors();

        $patient->refresh();
        $this->assertNull($patient->health_insurance_id);
        $this->assertNull($patient->affiliate_number);
    }

    public function test_patient_cannot_change_the_dni(): void
    {
        $this->seedCatalog();
        $patient = $this->makePatient([], ['dni' => '30111222', 'address' => 'Mitre 1']);

        $this->actingAs($patient->user)
            ->from('/settings/profile')
            ->patch('/settings/profile', [
                'name' => $patient->user->name,
                'email' => $patient->user->email,
                'birth_date' => '1990-01-01',
                'address' => 'Mitre 1',
                'health_insurance_id' => null,
                'dni' => '99999999',
            ])
            ->assertSessionHasErrors('dni');

        $this->assertSame('30111222', $patient->refresh()->dni);
    }

    public function test_professional_cannot_change_sensitive_data(): void
    {
        $this->seedCatalog();
        $professional = $this->makeProfessional([], ['dni' => '27000111', 'license_number' => 'MP 1']);

        $this->actingAs($professional->user)
            ->from('/settings/profile')
            ->patch('/settings/profile', [
                'name' => $professional->user->name,
                'email' => $professional->user->email,
                'license_number' => 'MP 2',
                'dni' => '1',
            ])
            ->assertSessionHasErrors(['license_number', 'dni']);

        $professional->refresh();
        $this->assertSame('MP 1', $professional->license_number);
        $this->assertSame('27000111', $professional->makeVisible('dni')->dni);
    }

    public function test_own_sensitive_permission_lets_a_professional_change_dni_degree_and_license(): void
    {
        $this->seedCatalog();
        $professional = $this->makeProfessional([], ['dni' => '27000111', 'license_number' => 'MP 1']);
        $professional->user->givePermissionTo('own.profile.sensitive.update');

        $this->actingAs($professional->user)
            ->from('/settings/profile')
            ->patch('/settings/profile', [
                'name' => $professional->user->name,
                'email' => $professional->user->email,
                'dni' => '27000222',
                'gender' => 'female',
                'degree' => 'licentiate',
                'license_number' => 'MP 2',
            ])
            ->assertSessionHasNoErrors();

        $professional->refresh();
        $this->assertSame('MP 2', $professional->license_number);
        $this->assertSame('27000222', $professional->makeVisible('dni')->dni);
        $this->assertSame('Lic.', $professional->title);
    }

    public function test_user_without_profile_permissions_cannot_update(): void
    {
        $this->seedCatalog();
        $user = User::factory()->create(['name' => 'Sin Rol']);

        $this->actingAs($user)
            ->patchJson('/settings/profile', ['name' => 'Otro', 'email' => $user->email])
            ->assertForbidden();

        $this->assertSame('Sin Rol', $user->refresh()->name);
    }

    public function test_user_can_delete_their_account()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->delete('/settings/profile', [
                'password' => 'password',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/');

        $this->assertGuest();
        $this->assertNull($user->fresh());
    }

    public function test_correct_password_must_be_provided_to_delete_account()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->from('/settings/profile')
            ->delete('/settings/profile', [
                'password' => 'wrong-password',
            ]);

        $response
            ->assertSessionHasErrors('password')
            ->assertRedirect('/settings/profile');

        $this->assertNotNull($user->fresh());
    }
}
