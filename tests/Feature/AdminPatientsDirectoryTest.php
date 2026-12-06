<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\HealthInsurance;
use App\Models\User;
use App\Support\RoleRedirector;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

class AdminPatientsDirectoryTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    public function test_patient_and_professional_cannot_access_patients_or_admins(): void
    {
        $patient = $this->makePatient();
        $professional = $this->makeProfessional();

        foreach ([$patient->user, $professional->user] as $user) {
            $this->actingAs($user)->get('/admin/pacientes')->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->get('/patients/create')->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->get('/admin/administradores')->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->get('/admin/administradores/crear')->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->post('/patients', [
                'name' => 'Nora Paciente',
                'email' => 'nora.admin@example.com',
                'password' => 'password',
                'dni' => '40111222',
                'birth_date' => '1995-04-10',
                'address' => 'Av. Siempre Viva 742',
            ])->assertRedirect(RoleRedirector::landing($user));
            $this->actingAs($user)->post('/admins', [
                'name' => 'Otro Admin',
                'email' => 'otro.admin@example.com',
                'password' => 'password',
                'role' => 'admin',
            ])->assertRedirect(RoleRedirector::landing($user));
        }
    }

    public function test_admin_can_access_patients_but_not_admins_catalog(): void
    {
        $admin = $this->makeAdmin();

        $this->actingAs($admin)->get('/admin/pacientes')->assertOk();
        $this->actingAs($admin)->getJson('/patients/create')->assertOk();
        $this->actingAs($admin)->get('/admin/administradores')->assertRedirect('/admin');
        $this->actingAs($admin)->get('/admin/administradores/crear')->assertRedirect('/admin');
        $this->actingAs($admin)->post('/admins', [
            'name' => 'Otro Admin',
            'email' => 'otro.admin@example.com',
            'password' => 'password',
            'role' => 'admin',
        ])->assertRedirect('/admin');
    }

    public function test_super_admin_creates_patient_without_logging_in_as_them(): void
    {
        $super = $this->makeSuperAdmin();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);

        $this->actingAs($super)
            ->getJson('/patients/create')
            ->assertOk()
            ->assertJsonStructure(['healthInsurances']);

        $this->actingAs($super)
            ->post('/patients', [
                'name' => 'Texto Libre',
                'email' => 'texto.admin@example.com',
                'password' => 'password',
                'dni' => '40111000',
                'birth_date' => '1995-04-10',
                'address' => 'Av. Siempre Viva 742',
                'health_insurance_id' => 'OSDE',
            ])
            ->assertSessionHasErrors('health_insurance_id');

        $this->assertNull(User::query()->where('email', 'texto.admin@example.com')->first());

        $this->actingAs($super)
            ->post('/patients', [
                'with_account' => true,
                'name' => 'Nora Paciente',
                'email' => 'nora.admin@example.com',
                'password' => 'password',
                'dni' => '40111222',
                'birth_date' => '1995-04-10',
                'address' => 'Av. Siempre Viva 742',
                'phone' => '1144445555',
                'health_insurance_id' => $osde->id,
                'affiliate_number' => '123456',
            ])
            ->assertRedirect('/admin/pacientes');

        $this->assertAuthenticatedAs($super);

        $user = User::query()->where('email', 'nora.admin@example.com')->first();
        $this->assertNotNull($user);
        $this->assertTrue($user->hasRole('patient'));
        $this->assertNotNull($user->patient);
        $this->assertSame('40111222', $user->patient->dni);
        $this->assertSame('Nora Paciente', $user->patient->name);
        $this->assertSame('nora.admin@example.com', $user->patient->email);
        $this->assertSame('1144445555', $user->patient->phone);
        $this->assertSame('OSDE', $user->patient->health_insurance);
        $this->assertDatabaseHas('patient_health_insurance', [
            'patient_id' => $user->patient->id,
            'health_insurance_id' => $osde->id,
        ]);
        $this->assertArrayNotHasKey('health_insurances', $user->patient->load('healthInsurances')->toArray());
    }

    public function test_admin_patient_create_rejects_duplicate_email_and_dni(): void
    {
        $super = $this->makeSuperAdmin();
        $existing = $this->makePatient(['email' => 'ya@example.com'], ['dni' => '33999888']);

        $this->actingAs($super)
            ->post('/patients', [
                'name' => 'Duplicado Mail',
                'email' => 'ya@example.com',
                'password' => 'password',
                'dni' => '40111223',
                'birth_date' => '1995-04-10',
                'address' => 'Av. Siempre Viva 742',
            ])
            ->assertSessionHasErrors('email');

        $this->actingAs($super)
            ->post('/patients', [
                'name' => 'Duplicado Dni',
                'email' => 'otro@example.com',
                'password' => 'password',
                'dni' => $existing->dni,
                'birth_date' => '1995-04-10',
                'address' => 'Av. Siempre Viva 742',
            ])
            ->assertSessionHasErrors('dni');

        $this->assertAuthenticatedAs($super);
        $this->assertNull(User::query()->where('email', 'otro@example.com')->first());
    }

    public function test_admin_patients_page_lists_professionals_for_assigning(): void
    {
        $admin = $this->makeAdmin();
        $professional = $this->makeProfessional();
        $this->makeProfessional([], ['specialty_ids' => []]);

        $this->actingAs($admin)
            ->get('/admin/pacientes')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Patients')
                ->has('professionals', 1)
                ->where('professionals.0.id', $professional->id)
                ->where('professionals.0.name', $professional->display_name));
    }

    public function test_there_is_no_individual_admin_patient_page(): void
    {
        $super = $this->makeSuperAdmin();
        $patient = $this->makePatient();

        $this->actingAs($super)->get('/admin/pacientes/'.$patient->id)->assertNotFound();
    }

    public function test_patient_profile_and_agenda_json_are_staff_with_catalog_view(): void
    {
        $this->travelTo(Carbon::parse('2026-10-07 10:30:00'));
        $super = $this->makeSuperAdmin();
        $admin = $this->makeAdmin();
        $patient = $this->makePatient(['name' => 'Nora Ficha']);
        $professional = $this->makeProfessional();

        Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $patient->id,
            'starts_at' => '2026-10-07 11:00:00',
            'ends_at' => '2026-10-07 11:20:00',
        ]);

        foreach ([$admin, $super] as $staff) {
            $this->actingAs($staff)
                ->getJson('/patients/'.$patient->id)
                ->assertOk()
                ->assertJsonPath('patient.name', 'Nora Ficha')
                ->assertJsonPath('patient.dni', $patient->dni);

            $this->actingAs($staff)
                ->getJson('/patients/'.$patient->id.'/agenda')
                ->assertOk()
                ->assertJsonPath('selectedDate', '2026-10-07')
                ->assertJsonPath('bookingTones.2026-10-07', 'has')
                ->assertJsonCount(1, 'timeline.appointments')
                ->assertJsonPath('timeline.appointments.0.professional.name', $professional->name);
        }

        $this->actingAs($super)->getJson('/patients/999999')->assertNotFound();
    }
}
