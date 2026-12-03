<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/**
 * d63: the migration drops the franjas loaded by date and keeps only those that are exactly one reservation.
 */
class WeeklyScheduleMigrationTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    public function test_only_sobreturno_windows_survive(): void
    {
        $this->seedCatalog();
        $this->travelTo(Carbon::parse('2026-10-07 08:00:00'));
        $professional = $this->makeProfessional();

        $dated = AvailabilityWindow::query()->create(['professional_id' => $professional->id, 'starts_at' => '2026-10-08 09:00:00', 'ends_at' => '2026-10-08 12:00:00']);
        $sobreturno = AvailabilityWindow::query()->create(['professional_id' => $professional->id, 'starts_at' => '2026-10-08 13:00:00', 'ends_at' => '2026-10-08 13:20:00']);
        Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $this->makePatient()->id,
            'specialty_id' => $professional->specialties()->firstOrFail()->id,
            'starts_at' => '2026-10-08 13:00:00',
            'ends_at' => '2026-10-08 13:20:00',
        ]);
        $booked = Appointment::factory()->create([
            'professional_id' => $professional->id,
            'patient_id' => $this->makePatient()->id,
            'specialty_id' => $professional->specialties()->firstOrFail()->id,
            'starts_at' => '2026-10-08 09:00:00',
            'ends_at' => '2026-10-08 09:20:00',
        ]);

        $migration = require database_path('migrations/2026_12_03_200000_create_availability_rules_and_exceptions_tables.php');
        $migration->pruneDatedWindows();

        $this->assertDatabaseMissing('availability_windows', ['id' => $dated->id]);
        $this->assertDatabaseHas('availability_windows', ['id' => $sobreturno->id]);
        $this->assertDatabaseHas('appointments', ['id' => $booked->id]);
    }
}
