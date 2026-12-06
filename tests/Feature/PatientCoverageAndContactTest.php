<?php

namespace Tests\Feature;

use App\Models\HealthInsurance;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d86: one obra social per patient (column), número de afiliado / credencial required with an obra,
 * email required only with an account, birth date serialized without time.
 */
class PatientCoverageAndContactTest extends TestCase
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
    private function chart(array $overrides = []): array
    {
        return array_merge([
            'with_account' => false,
            'name' => 'Nora Sin Correo',
            'email' => '',
            'password' => '',
            'dni' => '50999111',
            'birth_date' => '1990-05-10',
            'address' => 'Av. Siempre Viva 742',
            'phone' => '',
            'health_insurance_id' => '',
        ], $overrides);
    }

    public function test_staff_creates_a_chart_without_account_and_without_email(): void
    {
        $super = $this->makeSuperAdmin();

        $this->actingAs($super)
            ->post('/patients', $this->chart())
            ->assertSessionHasNoErrors()
            ->assertRedirect('/admin/pacientes');

        $chart = Patient::query()->where('dni', '50999111')->first();
        $this->assertNotNull($chart);
        $this->assertNull($chart->email);
        $this->assertNull($chart->user_id);

        /* Two charts without email can coexist (the unique index allows several NULLs). */
        $this->actingAs($super)
            ->post('/patients', $this->chart(['name' => 'Luis Sin Correo', 'dni' => '50999222']))
            ->assertSessionHasNoErrors();

        $this->assertSame(2, Patient::query()->whereNull('email')->count());
    }

    public function test_staff_must_give_an_email_when_creating_an_account(): void
    {
        $super = $this->makeSuperAdmin();

        $this->actingAs($super)
            ->post('/patients', $this->chart(['with_account' => true, 'password' => 'password']))
            ->assertSessionHasErrors(['email' => 'El correo es obligatorio para crear la cuenta.']);

        $this->assertNull(Patient::query()->where('dni', '50999111')->first());
    }

    public function test_self_registration_still_requires_an_email(): void
    {
        $this->post('/register', [
            'name' => 'Nora',
            'email' => '',
            'password' => 'password',
            'password_confirmation' => 'password',
            'dni' => '50999333',
            'birth_date' => '1990-05-10',
            'address' => 'Av. Siempre Viva 742',
        ])->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_registration_attaches_a_chart_without_email_by_dni(): void
    {
        $super = $this->makeSuperAdmin();

        $this->actingAs($super)->post('/patients', $this->chart())->assertSessionHasNoErrors();
        $chart = Patient::query()->where('dni', '50999111')->firstOrFail();
        auth()->logout();

        $this->post('/register', [
            'name' => 'Nora Con Cuenta',
            'email' => 'nora.nueva@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'dni' => '50999111',
            'birth_date' => '1991-01-01',
            'address' => 'Otra 123',
        ])->assertSessionHasErrors('birth_date');

        $this->assertNull($chart->fresh()->user_id);

        $this->post('/register', [
            'name' => 'Nora Con Cuenta',
            'email' => 'nora.nueva@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'dni' => '50999111',
            'birth_date' => '1990-05-10',
            'address' => 'Otra 123',
        ])->assertRedirect('/paciente');

        $user = User::query()->where('email', 'nora.nueva@example.com')->firstOrFail();
        $chart->refresh();
        $this->assertSame($user->id, $chart->user_id);
        $this->assertSame('nora.nueva@example.com', $chart->email);
        $this->assertSame(1, Patient::query()->where('dni', '50999111')->count());
    }

    public function test_affiliate_number_is_required_with_an_obra_social_and_dropped_for_particular(): void
    {
        $super = $this->makeSuperAdmin();
        $osde = HealthInsurance::factory()->create(['name' => 'OSDE']);

        $this->actingAs($super)
            ->post('/patients', $this->chart(['health_insurance_id' => $osde->id]))
            ->assertSessionHasErrors(['affiliate_number' => 'Cargá el número de afiliado / credencial de la obra social.']);

        $this->actingAs($super)
            ->post('/patients', $this->chart(['affiliate_number' => '999']))
            ->assertSessionHasNoErrors();

        $chart = Patient::query()->where('dni', '50999111')->firstOrFail();
        $this->assertNull($chart->health_insurance_id);
        $this->assertNull($chart->affiliate_number);

        $this->actingAs($super)
            ->patch('/patients/'.$chart->id.'/health-insurance', ['health_insurance_id' => $osde->id])
            ->assertSessionHasErrors('affiliate_number');

        $this->actingAs($super)
            ->patch('/patients/'.$chart->id.'/health-insurance', ['health_insurance_id' => $osde->id, 'affiliate_number' => 'CR-123'])
            ->assertSessionHasNoErrors();

        $chart->refresh();
        $this->assertSame($osde->id, $chart->health_insurance_id);
        $this->assertSame('CR-123', $chart->affiliate_number);
        $this->assertSame('OSDE', $chart->health_insurance);
    }

    public function test_birth_date_serializes_without_time(): void
    {
        $super = $this->makeSuperAdmin();
        $patient = $this->makePatient([], ['birth_date' => '1985-11-23']);

        $this->assertSame('1985-11-23', $patient->fresh()->toArray()['birth_date']);

        $this->actingAs($super)
            ->getJson('/patients/'.$patient->id)
            ->assertOk()
            ->assertJsonPath('patient.birth_date', '1985-11-23');
    }
}
