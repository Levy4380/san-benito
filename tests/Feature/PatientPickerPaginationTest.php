<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d77: the JSON patient searches of pickers and dialogs come 25 per page with `next_page` for «Ver más». */
class PatientPickerPaginationTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    /** @return list<int> */
    private function makePaginaPatients(int $count): array
    {
        $ids = [];

        for ($i = 1; $i <= $count; $i++) {
            $name = sprintf('Pagina Paciente %02d', $i);
            $ids[] = $this->makePatient(['name' => $name], ['name' => $name])->id;
        }

        return $ids;
    }

    public function test_booking_patient_search_pages_by_25(): void
    {
        $this->makePaginaPatients(30);
        $admin = $this->makeAdmin();

        $this->actingAs($admin)
            ->getJson('/patients/search?q=Pagina')
            ->assertOk()
            ->assertJsonCount(25, 'patients')
            ->assertJsonPath('next_page', 2)
            ->assertJsonPath('patients.0.name', 'Pagina Paciente 01');

        $this->actingAs($admin)
            ->getJson('/patients/search?q=Pagina&page=2')
            ->assertOk()
            ->assertJsonCount(5, 'patients')
            ->assertJsonPath('next_page', null)
            ->assertJsonPath('patients.0.name', 'Pagina Paciente 26');
    }

    public function test_link_patient_candidates_page_by_25(): void
    {
        $ids = $this->makePaginaPatients(31);
        $professional = $this->makeProfessional();
        $professional->patients()->syncWithoutDetaching([$ids[0]]);

        $this->actingAs($professional->user)
            ->getJson('/my-patients/candidates?q=Pagina')
            ->assertOk()
            ->assertJsonCount(25, 'candidates')
            ->assertJsonPath('next_page', 2);

        $this->actingAs($professional->user)
            ->getJson('/my-patients/candidates?q=Pagina&page=2')
            ->assertOk()
            ->assertJsonCount(5, 'candidates')
            ->assertJsonPath('next_page', null);

        $this->actingAs($professional->user)
            ->getJson('/my-patients/candidates?q=P')
            ->assertOk()
            ->assertJsonCount(0, 'candidates')
            ->assertJsonPath('next_page', null);
    }

    public function test_surgery_patient_searches_page_by_25(): void
    {
        $ids = $this->makePaginaPatients(27);
        $admin = $this->makeAdmin();

        $this->actingAs($admin)
            ->getJson('/admin/cirugias/pacientes?q=Pagina')
            ->assertOk()
            ->assertJsonCount(25, 'patients')
            ->assertJsonPath('next_page', 2);

        $this->actingAs($admin)
            ->getJson('/admin/cirugias/pacientes?q=Pagina&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'patients')
            ->assertJsonPath('next_page', null);

        $professional = $this->makeProfessional();
        $professional->patients()->syncWithoutDetaching($ids);

        $this->actingAs($professional->user)
            ->getJson('/profesional/cirugias/pacientes?q=Pagina&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'patients')
            ->assertJsonPath('next_page', null);
    }
}
