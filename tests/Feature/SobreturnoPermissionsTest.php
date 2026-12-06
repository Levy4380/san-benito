<?php

namespace Tests\Feature;

use App\Enums\Permission;
use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Surgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Spatie\Permission\Models\Role;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d65 — Turno dentro de franja: admin, professional (su agenda) y paciente (reserva). Sobreturno (fuera de
 * franja): solo admin (`appointments.overbook`) y el professional en su propia agenda (`own.appointments.overbook`).
 */
class SobreturnoPermissionsTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 10:30:00'));
    }

    public function test_role_packages_grant_overbook_only_to_staff_and_professionals(): void
    {
        $this->assertContains(Permission::AppointmentsOverbook, Permission::forRole('admin'));
        $this->assertContains(Permission::AppointmentsOverbook, Permission::forRole('super_admin'));
        $this->assertContains(Permission::OwnAppointmentsOverbook, Permission::forRole('professional'));
        $this->assertNotContains(Permission::AppointmentsOverbook, Permission::forRole('patient'));
        $this->assertNotContains(Permission::OwnAppointmentsOverbook, Permission::forRole('patient'));
    }

    public function test_professional_assigns_a_sobreturno_on_a_day_without_franja(): void
    {
        $professional = $this->makeProfessional();
        $patient = $this->linkedPatient($professional);

        $this->actingAs($professional->user)
            ->from('/profesional/mis-pacientes')
            ->post('/appointments', [
                'starts_at' => '2026-10-12 15:00:00',
                'specialty_id' => $professional->specialties()->firstOrFail()->id,
                'patient_id' => $patient->id,
            ])
            ->assertRedirect('/profesional/mis-pacientes')
            ->assertSessionHasNoErrors()
            ->assertSessionHas('toast.message', 'Asignaste el sobreturno de '.$patient->name.' el 12/10 a las 15:00.');

        $this->assertDatabaseHas('appointments', [
            'professional_id' => $professional->id,
            'patient_id' => $patient->id,
            'starts_at' => '2026-10-12 15:00:00',
        ]);
        $this->assertTrue(AvailabilityWindow::query()
            ->forProfessional($professional)
            ->where('starts_at', '2026-10-12 15:00:00')
            ->exists());
    }

    public function test_professional_without_overbook_permission_only_books_inside_franjas(): void
    {
        Role::findByName('professional')->revokePermissionTo(Permission::OwnAppointmentsOverbook->value);
        $professional = $this->makeProfessional();
        $patient = $this->linkedPatient($professional);

        $this->actingAs($professional->user)
            ->getJson("/professionals/{$professional->id}/slot-options?date=2026-10-12")
            ->assertOk()
            ->assertJsonPath('canOverbook', false);

        $this->actingAs($professional->user)
            ->postJson('/appointments', [
                'starts_at' => '2026-10-12 15:00:00',
                'specialty_id' => $professional->specialties()->firstOrFail()->id,
                'patient_id' => $patient->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('starts_at');

        $this->assertSame(0, Appointment::query()->count());
    }

    public function test_professional_cannot_overbook_on_another_agenda(): void
    {
        $professional = $this->makeProfessional();
        $other = $this->makeProfessional();
        $patient = $this->linkedPatient($professional);

        $this->actingAs($professional->user)
            ->postJson('/appointments', [
                'professional_id' => $other->id,
                'starts_at' => '2026-10-12 15:00:00',
                'specialty_id' => $other->specialties()->firstOrFail()->id,
                'patient_id' => $patient->id,
            ])
            ->assertForbidden();

        $this->assertSame(0, Appointment::query()->count());
    }

    public function test_patient_cannot_book_outside_a_franja(): void
    {
        $professional = $this->makeProfessional();
        AvailabilityWindow::factory()->create([
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-12 09:00:00',
            'ends_at' => '2026-10-12 10:00:00',
        ]);
        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->getJson("/professionals/{$professional->id}/slot-options?date=2026-10-12")
            ->assertOk()
            ->assertJsonPath('canOverbook', false)
            ->assertJsonPath('timeline', null);

        $this->actingAs($patient->user)
            ->postJson('/appointments', [
                'professional_id' => $professional->id,
                'starts_at' => '2026-10-12 15:00:00',
                'specialty_id' => $professional->specialties()->firstOrFail()->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('starts_at');

        $this->assertSame(0, Appointment::query()->count());
        $this->assertSame(1, AvailabilityWindow::query()->count());
    }

    public function test_admin_overbooks_only_with_the_overbook_permission(): void
    {
        $professional = $this->makeProfessional();
        $patient = $this->makePatient();
        $admin = $this->makeAdmin();
        $payload = [
            'professional_id' => $professional->id,
            'starts_at' => '2026-10-12 15:00:00',
            'specialty_id' => $professional->specialties()->firstOrFail()->id,
            'patient_id' => $patient->id,
        ];

        Role::findByName('admin')->revokePermissionTo(Permission::AppointmentsOverbook->value);

        $this->actingAs($admin->fresh())
            ->postJson('/appointments', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors('starts_at');
        $this->assertSame(0, Appointment::query()->count());

        Role::findByName('admin')->givePermissionTo(Permission::AppointmentsOverbook->value);

        $this->actingAs($admin->fresh())
            ->post('/appointments', $payload)
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('appointments', ['professional_id' => $professional->id, 'starts_at' => '2026-10-12 15:00:00']);
    }

    public function test_slot_options_timeline_lists_the_professionals_surgeries(): void
    {
        $professional = $this->makeProfessional();
        $surgery = Surgery::factory()->scheduled(Carbon::parse('2026-10-12 14:00:00'))->create([
            'professional_id' => $professional->id,
            'patient_id' => $this->makePatient()->id,
            'starts_at' => '2026-10-12 14:00:00',
            'ends_at' => '2026-10-12 15:00:00',
        ]);

        $this->actingAs($professional->user)
            ->getJson("/professionals/{$professional->id}/slot-options?date=2026-10-12")
            ->assertOk()
            ->assertJsonPath('canOverbook', true)
            ->assertJsonCount(0, 'timeline.windows')
            ->assertJsonCount(1, 'timeline.surgeries')
            ->assertJsonPath('timeline.surgeries.0.id', $surgery->id);
    }

    private function linkedPatient(Professional $professional): Patient
    {
        $patient = $this->makePatient();
        $professional->patients()->syncWithoutDetaching([$patient->id]);

        return $patient;
    }
}
