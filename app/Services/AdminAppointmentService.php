<?php

namespace App\Services;

use App\Models\Appointment;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Specialty;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

class AdminAppointmentService
{
    /**
     * @param  array{professional_id?: int|null, patient_id?: int|null, specialty_id?: int|null, date?: string|null}  $filters
     */
    public function paginate(array $filters, ?int $scopedProfessionalId = null): LengthAwarePaginator
    {
        // Buscador (staff + professional): past and future, newest first.
        $query = Appointment::query()
            ->orderByDesc('starts_at')
            ->with(['professional.specialties', 'patient.user', 'specialty']);

        if ($scopedProfessionalId !== null) {
            $query->forProfessional($scopedProfessionalId);
        } elseif (! empty($filters['professional_id'])) {
            $query->forProfessional((int) $filters['professional_id']);
        }

        if (! empty($filters['patient_id'])) {
            $query->forPatient((int) $filters['patient_id']);
        }

        if (! empty($filters['specialty_id'])) {
            $query->where('specialty_id', (int) $filters['specialty_id']);
        }

        if (! empty($filters['date'])) {
            $query->whereDate('starts_at', $filters['date']);
        }

        if (! empty($filters['upcoming'])) {
            // Futuros (d103): todavía no empezaron (zona horaria de la app), el más próximo primero.
            $query->where('starts_at', '>', now())->reorder('starts_at');
        }

        return $query->paginate(25)->withQueryString();
    }

    /**
     * @return array{professionals: Collection<int, Professional>, patients: Collection<int, Patient>, specialties: Collection<int, Specialty>}
     */
    public function filterOptions(?Professional $scopedProfessional = null): array
    {
        if ($scopedProfessional !== null) {
            return [
                'professionals' => new Collection,
                'patients' => Patient::query()
                    ->whereHas('appointments', function ($appointments) use ($scopedProfessional): void {
                        $appointments->where('professional_id', $scopedProfessional->id);
                    })
                    ->with('user')
                    ->orderBy('name')
                    ->get(),
                'specialties' => $scopedProfessional->specialties()->orderBy('name')->get(),
            ];
        }

        return [
            'professionals' => Professional::query()->orderBy('id')->get(),
            'patients' => Patient::query()->with('user')->orderBy('id')->get(),
            'specialties' => Specialty::query()->orderBy('name')->get(),
        ];
    }
}
