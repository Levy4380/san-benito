<?php

namespace App\Enums;

/**
 * Gender of a professional, used to build the visible title (Dr. / Dra., Lic. / Lic.).
 */
enum ProfessionalGender: string
{
    case Female = 'female';
    case Male = 'male';

    public function label(): string
    {
        return match ($this) {
            self::Female => 'Femenino',
            self::Male => 'Masculino',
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
