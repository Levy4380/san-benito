<?php

namespace Tests\Feature;

use App\Models\Surgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d109: la home del professional avisa cuántas cirugías propias aprobadas faltan programar. */
class ProfessionalHomeSurgeriesNoticeTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    public function test_home_counts_only_own_surgeries_waiting_to_be_scheduled(): void
    {
        $professional = $this->makeProfessional();
        $other = $this->makeProfessional();

        Surgery::factory()->toSchedule()->count(2)->create(['professional_id' => $professional->id]);
        Surgery::factory()->create(['professional_id' => $professional->id]); // pending
        Surgery::factory()->requested()->create(['professional_id' => $professional->id]);
        Surgery::factory()->toSchedule()->create(['professional_id' => $other->id]);

        $this->actingAs($professional->user)
            ->get('/profesional')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Professional/Home')
                ->where('surgeriesToSchedule', 2)
                ->has('appointmentsToReschedule'));
    }
}
