<?php

namespace App\Enums;

/**
 * d110: the notification mails that can be switched on/off (global switch in Configuración › Notificaciones, personal
 * switch in «Mi perfil»). Account mails (invitation, password, verification) are not here: they are always sent.
 */
enum NotificationType: string
{
    case SurgeryRequested = 'surgery_requested';
    case SurgeryApproved = 'surgery_approved';
    case AppointmentConfirmed = 'appointment_confirmed';
    case AppointmentReminder = 'appointment_reminder';
    case SurgeryReminder = 'surgery_reminder';

    public function label(): string
    {
        return match ($this) {
            self::SurgeryRequested => 'Cirugía solicitada',
            self::SurgeryApproved => 'Cirugía aprobada',
            self::AppointmentConfirmed => 'Confirmación de turno',
            self::AppointmentReminder => 'Recordatorio de turno',
            self::SurgeryReminder => 'Recordatorio de cirugía',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::SurgeryRequested => 'Avisa a los superadministradores cuando un profesional solicita una cirugía.',
            self::SurgeryApproved => 'Avisa al profesional que solicitó la cirugía cuando se aprueba.',
            self::AppointmentConfirmed => 'Le confirma al paciente el turno cuando se reserva.',
            self::AppointmentReminder => 'Le recuerda al paciente su turno de las próximas 24 horas (sale a las horas configuradas).',
            self::SurgeryReminder => 'Le recuerda al paciente su cirugía programada de las próximas 24 horas (sale a las horas configuradas).',
        };
    }

    public function audience(): string
    {
        return match ($this) {
            self::SurgeryRequested => 'Superadministradores',
            self::SurgeryApproved => 'Profesional',
            self::AppointmentConfirmed, self::AppointmentReminder, self::SurgeryReminder => 'Paciente',
        };
    }
}
