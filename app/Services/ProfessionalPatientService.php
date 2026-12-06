<?php

namespace App\Services;

use App\Models\Patient;
use App\Models\Professional;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Contracts\Pagination\Paginator;
use Illuminate\Pagination\Paginator as SimplePaginator;
use Illuminate\Support\Collection as SupportCollection;

class ProfessionalPatientService
{
    public function link(Professional $professional, Patient $patient): void
    {
        $professional->patients()->syncWithoutDetaching([$patient->id]);
    }

    public function findPatient(int $patientId): Patient
    {
        return Patient::query()->findOrFail($patientId);
    }

    public function profile(Patient $patient): Patient
    {
        return $patient->load(['user', 'healthInsurances']);
    }

    public function isLinked(Professional $professional, Patient $patient): bool
    {
        return $professional->patients()->where('patients.id', $patient->id)->exists();
    }

    /**
     * Vacío o "all" = Todas. Un id fuera del catálogo del professional no coincide con nadie.
     *
     * @param  SupportCollection<int, int>  $allowedIds
     * @return array{id: ?int, value: string}
     */
    public function parseOwnedFilter(mixed $input, SupportCollection $allowedIds): array
    {
        if (! is_string($input) || $input === '' || $input === 'all') {
            return ['id' => null, 'value' => 'all'];
        }

        $id = (int) $input;

        if (! $allowedIds->contains($id)) {
            return ['id' => 0, 'value' => $input];
        }

        return ['id' => $id, 'value' => $input];
    }

    /**
     * Linked patients of «Mis pacientes», 25 per page (d72).
     *
     * @return LengthAwarePaginator<int, Patient>
     */
    public function patientsFor(Professional $professional, ?int $healthInsuranceId = null, ?int $specialtyId = null, string $term = ''): LengthAwarePaginator
    {
        $query = $professional->patients()->with(['user', 'healthInsurances'])->orderBy('patients.id');
        $term = trim($term);

        /* d74: the search of «Mis pacientes» only looks among the linked patients. */
        if ($term !== '') {
            $query->where(fn ($patients) => $this->matchTerm($patients, $term));
        }

        $this->constrainPatients($query->getQuery(), $professional, $healthInsuranceId, $specialtyId);

        return $query->paginate(25)->withQueryString();
    }

    /**
     * @return Paginator<int, Patient>
     */
    public function searchRegisteredPatients(string $term, Professional $professional, ?int $healthInsuranceId = null, ?int $specialtyId = null, int $page = 1): Paginator
    {
        $term = trim($term);

        if (mb_strlen($term) < 2) {
            return new SimplePaginator([], 25, 1);
        }

        $query = Patient::query()
            ->with(['user', 'healthInsurances'])
            ->where(fn ($patients) => $this->matchTerm($patients, $term))
            /* d72/d74: only patients not linked yet (the «Vincular paciente» modal). */
            ->whereDoesntHave('professionals', fn ($professionals) => $professionals->whereKey($professional->id))
            ->orderBy('id');

        $this->constrainPatients($query, $professional, $healthInsuranceId, $specialtyId);

        /* d77: 25 per page, «Ver más» asks for the next one. */
        return $query->simplePaginate(25, ['*'], 'page', $page);
    }

    private function matchTerm(mixed $patients, string $term): void
    {
        $patients->where('patients.dni', 'like', '%'.$term.'%')
            ->orWhere('patients.name', 'like', '%'.$term.'%')
            ->orWhere('patients.email', 'like', '%'.$term.'%');
    }

    private function constrainPatients(mixed $query, Professional $professional, ?int $healthInsuranceId, ?int $specialtyId): void
    {
        if ($healthInsuranceId !== null) {
            $query->whereHas('healthInsurances', function ($insurances) use ($healthInsuranceId) {
                $insurances->whereKey($healthInsuranceId);
            });
        }

        if ($specialtyId !== null) {
            $query->whereHas('appointments', function ($appointments) use ($professional, $specialtyId) {
                $appointments->where('professional_id', $professional->id)->where('specialty_id', $specialtyId);
            });
        }
    }
}
