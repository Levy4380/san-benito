<?php

namespace App\Services;

use App\Models\Professional;
use App\Models\Specialty;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class ProfessionalSearchService
{
    /**
     * Query string `specialty_id`: vacío o "all" = Todas (lista completa).
     *
     * @return array{id: ?int, value: string}
     */
    public function parseSpecialtyFilter(mixed $input): array
    {
        if (! is_string($input) || $input === '' || $input === 'all') {
            return ['id' => null, 'value' => 'all'];
        }

        return ['id' => (int) $input, 'value' => $input];
    }

    /**
     * @return Collection<int, Professional>
     */
    public function search(?int $specialtyId, ?string $name, bool $filtered, bool $onlyWithSpecialties = false): Collection
    {
        if (! $filtered) {
            return new Collection;
        }

        return $this->query($specialtyId, $name, $onlyWithSpecialties)->get();
    }

    /**
     * Professional listings (staff and portal), 25 per page (d72).
     *
     * @return LengthAwarePaginator<int, Professional>
     */
    public function paginate(?int $specialtyId, ?string $name, bool $onlyWithSpecialties = false): LengthAwarePaginator
    {
        return $this->query($specialtyId, $name, $onlyWithSpecialties)->paginate(25)->withQueryString();
    }

    /**
     * @return Builder<Professional>
     */
    private function query(?int $specialtyId, ?string $name, bool $onlyWithSpecialties): Builder
    {
        $query = Professional::query()->with(['specialties']);

        if ($onlyWithSpecialties) {
            $query->withSpecialties();
        }

        if ($specialtyId !== null) {
            $query->forSpecialty($specialtyId);
        }

        $name = trim((string) $name);

        if ($name !== '') {
            $query->nameLike($name);
        }

        return $query->orderBy('professionals.id');
    }

    public function profile(Professional $professional): Professional
    {
        return $professional->load(['specialties']);
    }

    /**
     * @return Collection<int, Specialty>
     */
    public function specialties(bool $onlyWithProfessionals = false): Collection
    {
        $query = Specialty::query()->orderBy('name');

        if ($onlyWithProfessionals) {
            $query->has('professionals');
        }

        return $query->get();
    }
}
