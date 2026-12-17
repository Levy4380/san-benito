<?php

namespace App\Enums;

/**
 * d109: the notification mails that can be switched on/off (global switch in Configuración › Notificaciones, personal
 * switch in «Mi perfil»). Account mails (invitation, password, verification) are not here: they are always sent.
 */
enum NotificationType: string
{
    case SurgeryRequested = 'surgery_requested';
    case SurgeryApproved = 'surgery_approved';
    case AppointmentConfirmed = 'appointment_confirmed';

    public function label(): string
    {
        return match ($this) {
            self::SurgeryRequested => 'Cirugía solicitada',
            self::SurgeryApproved => 'Cirugía aprobada',
            self::AppointmentConfirmed => 'Confirmación de turno',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::SurgeryRequested => 'Avisa a los superadministradores cuando un profesional solicita una cirugía.',
            self::SurgeryApproved => 'Avisa al profesional que solicitó la cirugía cuando se aprueba.',
            self::AppointmentConfirmed => 'Le confirma al paciente el turno cuando se reserva.',
        };
    }

    public function audience(): string
    {
        return match ($this) {
            self::SurgeryRequested => 'Superadministradores',
            self::SurgeryApproved => 'Profesional',
            self::AppointmentConfirmed => 'Paciente',
        };
    }
}
