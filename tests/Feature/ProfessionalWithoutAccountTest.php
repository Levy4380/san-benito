<?php

namespace Tests\Feature;

use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Models\HealthInsurance;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Specialty;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d55: professional record with its own identity, title from gender + degree, account optional. */
class ProfessionalWithoutAccountTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    public function test_admin_creates_a_professional_without_account(): void
    {
        $admin = $this->makeAdmin();
        $specialty = Specialty::query()->firstOrFail();
        $usersBefore = User::query()->count();
        $rolesBefore = DB::table('model_has_roles')->count();

        $this->actingAs($admin)
            ->getJson('/professionals/create')
            ->assertOk()
            ->assertJsonStructure(['specialties', 'healthInsurances', 'genders', 'degrees']);

        $this->actingAs($admin)
            ->post('/professionals', [
                'with_account' => false,
                'name' => 'Videla Lynch Ángeles',
                'dni' => '28111222',
                'gender' => 'female',
                'degree' => 'doctor',
                'license_number' => 'MP-1234',
                'specialty_ids' => [$specialty->id],
            ])
            ->assertRedirect('/admin/profesionales');

        $this->assertSame($usersBefore, User::query()->count());
        $this->assertSame($rolesBefore, DB::table('model_has_roles')->count());

        $professional = Professional::query()->where('dni', '28111222')->firstOrFail();
        $this->assertNull($professional->user_id);
        $this->assertNull($professional->email);
        $this->assertFalse($professional->has_account);
        $this->assertSame(ProfessionalGender::Female, $professional->gender);
        $this->assertSame(ProfessionalDegree::Doctor, $professional->degree);
        $this->assertSame('Dra. Videla Lynch Ángeles', $professional->display_name);
        $this->assertTrue($professional->specialties()->whereKey($specialty->id)->exists());

        $this->actingAs($admin)
            ->get('/admin/profesionales?q=Videla')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('professionals.data', 1)
                ->where('professionals.data.0.display_name', 'Dra. Videla Lynch Ángeles')
                ->where('professionals.data.0.dni', '28111222')
                ->where('professionals.data.0.has_account', false));
    }

    public function test_admin_creates_a_professional_with_account(): void
    {
        $admin = $this->makeAdmin();

        $this->actingAs($admin)
            ->post('/professionals', [
                'with_account' => true,
                'name' => 'Gagna Evangelina',
                'email' => 'gagna@example.com',
                'password' => 'password',
                'dni' => '30111222',
                'gender' => 'female',
                'degree' => 'licentiate',
                'license_number' => 'MP-2234',
                'specialty_ids' => [Specialty::query()->firstOrFail()->id],
            ])
            ->assertRedirect('/admin/profesionales');

        $user = User::query()->where('email', 'gagna@example.com')->firstOrFail();
        $this->assertTrue($user->hasRole('professional'));
        $this->assertSame('Lic. Gagna Evangelina', $user->professional->display_name);
        $this->assertSame('gagna@example.com', $user->professional->email);
    }

    public function test_professional_creation_validates_identity_fields(): void
    {
        $admin = $this->makeAdmin();
        $existing = $this->makeProfessional([], ['dni' => '30999888']);
        $specialty = Specialty::query()->firstOrFail();

        $this->actingAs($admin)
            ->from('/admin/profesionales')
            ->post('/professionals', [
                'with_account' => true,
                'name' => 'Sin Datos',
                'license_number' => 'MP-3234',
                'specialty_ids' => [$specialty->id],
            ])
            ->assertSessionHasErrors(['email', 'password', 'dni', 'gender', 'degree']);

        $this->actingAs($admin)
            ->from('/admin/profesionales')
            ->post('/professionals', [
                'name' => 'DNI Repetido',
                'dni' => $existing->dni,
                'gender' => 'other',
                'degree' => 'nurse',
                'license_number' => 'MP-3235',
                'specialty_ids' => [$specialty->id],
            ])
            ->assertSessionHasErrors(['dni', 'gender', 'degree'])
            ->assertSessionDoesntHaveErrors(['email', 'password']);

        $this->assertDatabaseMissing('professionals', ['license_number' => 'MP-3234']);
        $this->assertDatabaseMissing('professionals', ['license_number' => 'MP-3235']);
    }

    public function test_title_follows_gender_and_degree(): void
    {
        $cases = [
            ['male', 'doctor', 'Dr.'],
            ['female', 'doctor', 'Dra.'],
            ['male', 'licentiate', 'Lic.'],
            ['female', 'licentiate', 'Lic.'],
        ];

        foreach ($cases as [$gender, $degree, $title]) {
            $professional = Professional::factory()->withoutAccount()->create([
                'name' => 'Prueba',
                'gender' => $gender,
                'degree' => $degree,
            ]);

            $this->assertSame($title, $professional->title);
            $this->assertSame($title.' Prueba', $professional->display_name);
        }
    }

    public function test_patients_see_a_professional_without_account_with_its_title(): void
    {
        Professional::factory()->withoutAccount()->create([
            'name' => 'Serrano Facundo',
            'gender' => 'male',
            'degree' => 'doctor',
        ]);
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->get('/paciente/profesionales?q=Serrano')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('professionals.data', 1)
                ->where('professionals.data.0.display_name', 'Dr. Serrano Facundo')
                ->where('professionals.data.0.has_account', false));
    }

    public function test_professional_dni_is_hidden_outside_the_staff_catalog(): void
    {
        $professional = $this->makeProfessional(['name' => 'Ana Pérez'], ['dni' => '27000111']);
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->get('/paciente/profesionales')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('professionals.data.0.id', $professional->id)
                ->missing('professionals.data.0.dni'));
    }

    public function test_profile_edit_keeps_professional_identity_in_sync(): void
    {
        $professional = $this->makeProfessional(['name' => 'Nombre Viejo', 'email' => 'viejo@example.com']);

        $this->actingAs($professional->user)
            ->patch('/settings/profile', [
                'name' => 'Nombre Nuevo',
                'email' => 'nuevo@example.com',
            ])
            ->assertSessionHasNoErrors();

        $professional->refresh();
        $this->assertSame('Nombre Nuevo', $professional->name);
        $this->assertSame('nuevo@example.com', $professional->email);
    }

    public function test_patient_affiliate_number_follows_the_health_insurance(): void
    {
        $super = $this->makeSuperAdmin();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);

        $this->actingAs($super)
            ->from('/admin/pacientes')
            ->post('/patients', [
                'name' => 'Sin Afiliado',
                'email' => 'sin.afiliado@example.com',
                'dni' => '40111222',
                'birth_date' => '1990-01-01',
                'health_insurance_id' => $osde->id,
            ])
            ->assertSessionHasErrors(['address', 'affiliate_number']);

        $this->actingAs($super)
            ->post('/patients', [
                'name' => 'Con Afiliado',
                'email' => 'con.afiliado@example.com',
                'dni' => '40111223',
                'birth_date' => '1990-01-01',
                'address' => 'San Martín 100',
                'health_insurance_id' => $osde->id,
                'affiliate_number' => 'OSDE-555',
            ])
            ->assertRedirect('/admin/pacientes');

        $patient = Patient::query()->where('dni', '40111223')->firstOrFail();
        $this->assertSame('San Martín 100', $patient->address);
        $this->assertSame('OSDE-555', $patient->affiliate_number);

        $this->actingAs($super)
            ->patch('/patients/'.$patient->id.'/health-insurance', ['health_insurance_id' => ''])
            ->assertRedirect();

        $this->assertNull($patient->refresh()->affiliate_number);

        $this->actingAs($super)
            ->post('/patients', [
                'name' => 'Particular',
                'email' => 'particular@example.com',
                'dni' => '40111224',
                'birth_date' => '1990-01-01',
                'address' => 'Belgrano 200',
                'health_insurance_id' => '',
                'affiliate_number' => 'IGNORADO',
            ])
            ->assertRedirect('/admin/pacientes');

        $this->assertNull(Patient::query()->where('dni', '40111224')->firstOrFail()->affiliate_number);
    }
}
