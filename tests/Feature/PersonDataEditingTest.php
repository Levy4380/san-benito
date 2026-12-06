<?php

namespace Tests\Feature;

use App\Models\HealthInsurance;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d87: who edits whose data from the fichas. Patient and professional only their own basic data; admin basic and
 * sensitive data of patients and professionals (and their own basic data); super admin also other admins and super admins.
 */
class PersonDataEditingTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    /**
     * @return array<string, mixed>
     */
    private function patientPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Paciente Editado',
            'email' => 'editado@example.com',
            'phone' => '2920 000111',
            'birth_date' => '1985-07-08',
            'address' => 'Belgrano 50',
            'health_insurance_id' => null,
        ], $overrides);
    }

    public function test_admin_edits_basic_and_sensitive_data_of_a_patient_and_syncs_the_account(): void
    {
        $admin = $this->makeAdmin();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);
        $patient = $this->makePatient(['email' => 'antes@example.com'], ['dni' => '30111222', 'address' => 'Mitre 1']);

        $this->actingAs($admin)
            ->from('/admin/pacientes')
            ->patch("/patients/{$patient->id}/data", $this->patientPayload([
                'dni' => '30999888',
                'health_insurance_id' => $osde->id,
                'affiliate_number' => 'CRED-1',
            ]))
            ->assertSessionHasNoErrors()
            ->assertRedirect('/admin/pacientes');

        $patient->refresh();
        $this->assertSame('30999888', $patient->dni);
        $this->assertSame('Paciente Editado', $patient->name);
        $this->assertSame('editado@example.com', $patient->email);
        $this->assertSame('1985-07-08', $patient->birth_date->format('Y-m-d'));
        $this->assertSame($osde->id, $patient->health_insurance_id);
        $this->assertSame('CRED-1', $patient->affiliate_number);
        $this->assertSame('Paciente Editado', $patient->user->name);
        $this->assertSame('editado@example.com', $patient->user->email);
        $this->assertNull($patient->user->email_verified_at);
    }

    public function test_admin_edits_a_patient_without_account_and_email_is_optional(): void
    {
        $admin = $this->makeAdmin();
        $patient = $this->makePatient([], ['address' => 'Mitre 1']);
        $patient->update(['user_id' => null]);

        $this->actingAs($admin)
            ->patch("/patients/{$patient->id}/data", $this->patientPayload(['email' => '']))
            ->assertSessionHasNoErrors();

        $this->assertNull($patient->refresh()->email);
    }

    public function test_admin_edits_basic_and_sensitive_data_of_a_professional(): void
    {
        $admin = $this->makeAdmin();
        $professional = $this->makeProfessional(['email' => 'doc@example.com'], ['dni' => '27000111', 'license_number' => 'MP 1']);

        $this->actingAs($admin)
            ->patch("/professionals/{$professional->id}/data", [
                'name' => 'Laura Gómez',
                'email' => 'laura@example.com',
                'phone' => null,
                'dni' => '27000222',
                'gender' => 'female',
                'degree' => 'doctor',
                'license_number' => 'MP 2',
            ])
            ->assertSessionHasNoErrors();

        $professional->refresh();
        $this->assertSame('Laura Gómez', $professional->name);
        $this->assertSame('MP 2', $professional->license_number);
        $this->assertSame('27000222', $professional->makeVisible('dni')->dni);
        $this->assertSame('Dra.', $professional->title);
        $this->assertSame('laura@example.com', $professional->user->email);
    }

    public function test_admin_cannot_edit_another_admin_or_a_super_admin(): void
    {
        $admin = $this->makeAdmin();
        $other = $this->makeAdmin(['name' => 'Otro Admin']);
        $super = $this->makeSuperAdmin(['name' => 'Super']);

        foreach ([$other, $super] as $target) {
            $this->actingAs($admin)
                ->patchJson("/admins/{$target->id}/data", ['name' => 'Cambiado', 'email' => $target->email])
                ->assertForbidden();
        }

        $this->assertSame('Otro Admin', $other->refresh()->name);
        $this->assertSame('Super', $super->refresh()->name);
    }

    public function test_admin_edits_own_basic_data_from_the_profile(): void
    {
        $admin = $this->makeAdmin();

        $this->actingAs($admin)
            ->patch('/settings/profile', ['name' => 'Admin Nuevo', 'email' => $admin->email])
            ->assertSessionHasNoErrors();

        $this->assertSame('Admin Nuevo', $admin->refresh()->name);
    }

    public function test_super_admin_edits_admins_and_other_super_admins(): void
    {
        $super = $this->makeSuperAdmin();
        $admin = $this->makeAdmin();
        $otherSuper = $this->makeSuperAdmin();

        foreach ([$admin, $otherSuper] as $target) {
            $this->actingAs($super)
                ->patch("/admins/{$target->id}/data", ['name' => 'Renombrado', 'email' => $target->email, 'phone' => '2920 1'])
                ->assertSessionHasNoErrors();

            $target->refresh();
            $this->assertSame('Renombrado', $target->name);
            $this->assertSame('2920 1', $target->phone);
        }
    }

    public function test_super_admin_edits_patients_and_professionals(): void
    {
        $super = $this->makeSuperAdmin();
        $patient = $this->makePatient([], ['dni' => '30111222', 'address' => 'Mitre 1']);

        $this->actingAs($super)
            ->patch("/patients/{$patient->id}/data", $this->patientPayload(['dni' => '30111333']))
            ->assertSessionHasNoErrors();

        $this->assertSame('30111333', $patient->refresh()->dni);
    }

    public function test_admin_endpoint_only_targets_staff_users(): void
    {
        $super = $this->makeSuperAdmin();
        $patient = $this->makePatient();

        $this->actingAs($super)
            ->patch("/admins/{$patient->user->id}/data", ['name' => 'X', 'email' => $patient->user->email])
            ->assertNotFound();
    }

    public function test_patient_and_professional_cannot_edit_other_people(): void
    {
        $patient = $this->makePatient([], ['address' => 'Mitre 1']);
        $professional = $this->makeProfessional();
        $otherPatient = $this->makePatient([], ['address' => 'Mitre 2']);

        foreach ([$patient->user, $professional->user] as $viewer) {
            $this->actingAs($viewer)
                ->patchJson("/patients/{$otherPatient->id}/data", $this->patientPayload())
                ->assertForbidden();

            $this->actingAs($viewer)
                ->patchJson("/professionals/{$professional->id}/data", ['name' => 'X', 'email' => 'x@example.com'])
                ->assertForbidden();
        }
    }

    public function test_patient_ficha_tells_staff_what_they_can_edit(): void
    {
        $admin = $this->makeAdmin();
        $patient = $this->makePatient();

        $this->actingAs($admin)
            ->getJson("/patients/{$patient->id}")
            ->assertOk()
            ->assertJsonPath('canEditBasic', true)
            ->assertJsonPath('canEditSensitive', true);
    }
}
