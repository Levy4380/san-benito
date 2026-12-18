<?php

namespace App\Enums;

use App\Models\User;

enum Permission: string
{
    case PortalHome = 'portal.home';
    case StaffHome = 'staff.home';
    case ProfessionalsBrowse = 'professionals.browse';
    case AppointmentsBook = 'appointments.book';

    case OwnAppointmentsView = 'own.appointments.view';
    case OwnAppointmentsCancel = 'own.appointments.cancel';
    /** Patient: Buscador «Mis cirugías» (the surgeries where they are the patient). */
    case OwnPatientSurgeriesView = 'own.patient_surgeries.view';
    case OwnAppointmentsAssign = 'own.appointments.assign';
    case OwnAppointmentsAttendance = 'own.appointments.attendance';
    case OwnAppointmentsReschedule = 'own.appointments.reschedule';
    case OwnAppointmentsOverbook = 'own.appointments.overbook';
    case OwnAgendaView = 'own.agenda.view';
    case OwnAgendaSettingsUpdate = 'own.agenda.settings.update';
    case OwnPatientsView = 'own.patients.view';
    case OwnPatientsLink = 'own.patients.link';
    case OwnAvailabilityCreate = 'own.availability.create';
    case OwnAvailabilityProgram = 'own.availability.program';
    case OwnAvailabilityDelete = 'own.availability.delete';
    case OwnSurgeriesView = 'own.surgeries.view';
    case OwnSurgeriesCreate = 'own.surgeries.create';
    case OwnSurgeriesSchedule = 'own.surgeries.schedule';
    case OwnSurgeriesAttendance = 'own.surgeries.attendance';

    case AppointmentsCancel = 'appointments.cancel';
    case AppointmentsAssign = 'appointments.assign';
    case AppointmentsAttendance = 'appointments.attendance';
    case AppointmentsReschedule = 'appointments.reschedule';
    case AppointmentsOverbook = 'appointments.overbook';
    case AppointmentsCatalogView = 'appointments.catalog.view';
    case PatientsLink = 'patients.link';
    case AvailabilityCreate = 'availability.create';
    case AvailabilityProgram = 'availability.program';
    case AvailabilityDelete = 'availability.delete';
    case ProfessionalsCatalogView = 'professionals.catalog.view';
    case ProfessionalsCreate = 'professionals.create';
    case SurgeriesCatalogView = 'surgeries.catalog.view';
    case SurgeriesCreate = 'surgeries.create';
    case SurgeriesRequest = 'surgeries.request';
    case SurgeriesApprove = 'surgeries.approve';
    case SurgeriesSchedule = 'surgeries.schedule';
    case SurgeriesAttendance = 'surgeries.attendance';
    case PatientsCatalogView = 'patients.catalog.view';
    case PatientsCreate = 'patients.create';
    case AdminsManage = 'admins.manage';
    case SpecialtiesManage = 'specialties.manage';
    case HealthInsurancesManage = 'health_insurances.manage';
    case ClinicManage = 'clinic.manage';
    /** d110: global on/off of each notification mail (Configuración › Notificaciones). */
    case NotificationsManage = 'notifications.manage';

    /** d87: own profile, basic data (name, email, phone; patient: birth date, address, obra social and afiliado). */
    case OwnProfileBasicUpdate = 'own.profile.basic.update';
    /** d87: own profile, sensitive data (DNI; professional: grado, género, matrícula). Created, no role has it yet. */
    case OwnProfileSensitiveUpdate = 'own.profile.sensitive.update';
    /** d87: basic data of any user (includes the own profile). */
    case ProfileBasicUpdate = 'profile.basic.update';
    /** d87: sensitive data of any user (includes the own profile). */
    case ProfileSensitiveUpdate = 'profile.sensitive.update';

    /**
     * d87: own profile; the any permission covers it too (`App\Support\ProfileEditing`).
     */
    public static function canEditOwnBasic(?User $user): bool
    {
        return self::OwnProfileBasicUpdate->allows($user) || self::ProfileBasicUpdate->allows($user);
    }

    public static function canEditOwnSensitive(?User $user): bool
    {
        return self::OwnProfileSensitiveUpdate->allows($user) || self::ProfileSensitiveUpdate->allows($user);
    }

    public function allows(?User $user): bool
    {
        return $user !== null && $user->can($this->value);
    }

    public function own(): ?self
    {
        if (str_starts_with($this->value, 'own.')) {
            return $this;
        }

        return self::tryFrom('own.'.$this->value);
    }

    /**
     * @return list<string>
     */
    public static function names(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * @return list<self>
     */
    public static function forRole(string $role): array
    {
        $staff = [
            self::StaffHome,
            self::ProfessionalsBrowse,
            self::AppointmentsCancel,
            self::AppointmentsAssign,
            self::AppointmentsAttendance,
            self::AppointmentsReschedule,
            self::AppointmentsOverbook,
            self::PatientsLink,
            self::AvailabilityCreate,
            self::AvailabilityProgram,
            self::AvailabilityDelete,
            self::AppointmentsCatalogView,
            self::ProfessionalsCatalogView,
            self::ProfessionalsCreate,
            self::SurgeriesCatalogView,
            self::SurgeriesCreate,
            self::SurgeriesRequest,
            self::SurgeriesApprove,
            self::SurgeriesSchedule,
            self::SurgeriesAttendance,
            self::PatientsCatalogView,
            self::PatientsCreate,
            self::ProfileBasicUpdate,
            self::ProfileSensitiveUpdate,
        ];

        return match ($role) {
            'patient' => [
                self::PortalHome,
                self::ProfessionalsBrowse,
                self::AppointmentsBook,
                self::OwnAppointmentsView,
                self::OwnAppointmentsCancel,
                self::OwnPatientSurgeriesView,
                self::OwnProfileBasicUpdate,
            ],
            'professional' => [
                self::PortalHome,
                self::OwnAppointmentsCancel,
                self::OwnAgendaView,
                self::OwnAppointmentsAssign,
                self::OwnAppointmentsAttendance,
                self::OwnAppointmentsReschedule,
                self::OwnAppointmentsOverbook,
                self::OwnPatientsView,
                self::OwnPatientsLink,
                self::OwnAgendaSettingsUpdate,
                self::OwnAvailabilityCreate,
                self::OwnAvailabilityProgram,
                self::OwnAvailabilityDelete,
                self::OwnSurgeriesView,
                self::OwnSurgeriesCreate,
                self::OwnSurgeriesSchedule,
                self::OwnSurgeriesAttendance,
                self::OwnProfileBasicUpdate,
            ],
            'admin' => $staff,
            'super_admin' => [
                ...$staff,
                self::AdminsManage,
                self::SpecialtiesManage,
                self::HealthInsurancesManage,
                self::ClinicManage,
                self::NotificationsManage,
            ],
            default => [],
        };
    }

    /**
     * @return list<string>
     */
    public static function namesForRole(string $role): array
    {
        return array_map(
            fn (self $permission) => $permission->value,
            self::forRole($role),
        );
    }

    /**
     * @return list<string>
     */
    public static function roles(): array
    {
        return ['patient', 'professional', 'admin', 'super_admin'];
    }

    public static function middleware(self $permission, self ...$more): string
    {
        $names = array_map(
            fn (self $item) => $item->value,
            [$permission, ...$more],
        );

        return 'permission:'.implode('|', $names);
    }
}
