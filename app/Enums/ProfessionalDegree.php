<?php

namespace App\Enums;

/**
 * Academic degree of a professional: médicos (Dr./Dra.) vs licenciados (Lic.).
 */
enum ProfessionalDegree: string
{
    case Doctor = 'doctor';
    case Licentiate = 'licentiate';

    public function label(): string
    {
        return match ($this) {
            self::Doctor => 'Médico/a',
            self::Licentiate => 'Licenciado/a',
        };
    }

    public function title(ProfessionalGender $gender): string
    {
        return match ($this) {
            self::Doctor => $gender === ProfessionalGender::Female ? 'Dra.' : 'Dr.',
            self::Licentiate => 'Lic.',
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
