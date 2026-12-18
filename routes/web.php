<?php

use App\Enums\Permission;
use App\Http\Controllers\Admin\AdminController as AdminAdminController;
use App\Http\Controllers\Admin\AppointmentController as AdminAppointmentController;
use App\Http\Controllers\Admin\ClinicScheduleController as AdminClinicScheduleController;
use App\Http\Controllers\Admin\HealthInsuranceController as AdminHealthInsuranceController;
use App\Http\Controllers\Admin\HomeController as AdminHomeController;
use App\Http\Controllers\Admin\PatientController as AdminPatientController;
use App\Http\Controllers\Admin\ProfessionalAgendaController as AdminProfessionalAgendaController;
use App\Http\Controllers\Admin\ProfessionalController as AdminProfessionalController;
use App\Http\Controllers\Admin\ProfessionalHealthInsuranceController as AdminProfessionalHealthInsuranceController;
use App\Http\Controllers\Admin\ProfessionalPatientController as AdminProfessionalPatientController;
use App\Http\Controllers\Admin\ProfessionalSpecialtyController as AdminProfessionalSpecialtyController;
use App\Http\Controllers\Admin\ProfessionalWindowController as AdminProfessionalWindowController;
use App\Http\Controllers\Admin\NotificationSettingsController as AdminNotificationSettingsController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Admin\SpecialtyController as AdminSpecialtyController;
use App\Http\Controllers\Admin\SurgeryController as AdminSurgeryController;
use App\Http\Controllers\AgendaController;
use App\Http\Controllers\AppointmentAttendanceController;
use App\Http\Controllers\AppointmentCancellationController;
use App\Http\Controllers\AppointmentController;
use App\Http\Controllers\AppointmentRescheduleController;
use App\Http\Controllers\AvailabilityWindowController;
use App\Http\Controllers\BookingWizardController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\MyAppointmentsController;
use App\Http\Controllers\MyPatientsController;
use App\Http\Controllers\PatientBookingDoneController;
use App\Http\Controllers\PatientHomeController;
use App\Http\Controllers\PatientProfileController;
use App\Http\Controllers\PatientUpcomingController;
use App\Http\Controllers\Patient\SearchController as PatientSearchHubController;
use App\Http\Controllers\PatientSearchController;
use App\Http\Controllers\Admin\AccountInvitationController as AdminAccountInvitationController;
use App\Http\Controllers\PersonDataController;
use App\Http\Controllers\Professional\AppointmentSearchController as ProfessionalAppointmentSearchController;
use App\Http\Controllers\Professional\SurgeryController as ProfessionalSurgeryController;
use App\Http\Controllers\ProfessionalHomeController;
use App\Http\Controllers\ProfessionalProfileController;
use App\Http\Controllers\ProfessionalSearchController;
use App\Http\Controllers\ProfessionalSlotsController;
use App\Http\Controllers\Settings\ProfessionalAgendaSettingsController;
use App\Http\Controllers\SlotOptionsController;
use App\Http\Controllers\SurgeryAttendanceController;
use App\Http\Controllers\WeeklyScheduleController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', [HomeController::class, 'index'])->name('home');
Route::get('/home', [HomeController::class, 'index']);

Route::middleware('auth')->group(function () {
    Route::delete('/appointments/{appointment}', [AppointmentCancellationController::class, 'destroy'])
        ->middleware(Permission::middleware(Permission::OwnAppointmentsCancel, Permission::AppointmentsCancel))
        ->name('appointments.destroy');

    Route::patch('/appointments/{appointment}/attendance', [AppointmentAttendanceController::class, 'update'])
        ->middleware(Permission::middleware(Permission::OwnAppointmentsAttendance, Permission::AppointmentsAttendance))
        ->name('appointments.attendance.update');

    Route::patch('/surgeries/{surgery}/attendance', [SurgeryAttendanceController::class, 'update'])
        ->middleware(Permission::middleware(Permission::OwnSurgeriesAttendance, Permission::SurgeriesAttendance))
        ->name('surgeries.attendance.update');

    Route::middleware(Permission::middleware(Permission::OwnAppointmentsReschedule, Permission::AppointmentsReschedule))->group(function () {
        Route::get('/appointments/{appointment}/reschedule-options', [AppointmentRescheduleController::class, 'options'])
            ->name('appointments.reschedule.options');
        Route::patch('/appointments/{appointment}/reschedule', [AppointmentRescheduleController::class, 'update'])
            ->name('appointments.reschedule.update');
    });

    /* Booking (patient, professional, staff): one endpoint, one FormRequest, rules per capability. */
    Route::middleware(Permission::middleware(Permission::AppointmentsBook, Permission::OwnAppointmentsAssign, Permission::AppointmentsAssign))->group(function () {
        Route::post('/appointments', [AppointmentController::class, 'store'])->name('appointments.store');
    });

    Route::middleware(Permission::middleware(Permission::ProfessionalsBrowse, Permission::OwnAppointmentsAssign, Permission::AppointmentsAssign))->group(function () {
        /* One slot payload for every picker; what the viewer may see is decided in SlotOptionsService. */
        Route::get('/professionals/{professional}/slot-options', [SlotOptionsController::class, 'show'])
            ->whereNumber('professional')
            ->name('professionals.slot-options');
    });

    Route::middleware(Permission::middleware(Permission::OwnAppointmentsAssign, Permission::AppointmentsAssign))->group(function () {
        Route::get('/patients/search', [PatientSearchController::class, 'index'])->name('patients.search');
    });

    Route::middleware(Permission::middleware(Permission::AppointmentsBook, Permission::AppointmentsAssign))->group(function () {
        /* Legacy alias of POST /appointments (professional in the URL). */
        Route::post('/professionals/{professional}/appointments', [AppointmentController::class, 'store'])
            ->name('professionals.appointments.store');
    });

    Route::middleware(Permission::middleware(Permission::OwnAvailabilityCreate))->group(function () {
        Route::post('/agenda/windows', [AvailabilityWindowController::class, 'store'])->name('agenda.windows.store');
    });

    Route::middleware(Permission::middleware(Permission::OwnAvailabilityDelete))->group(function () {
        Route::delete('/agenda/windows/{window}', [AvailabilityWindowController::class, 'destroy'])->name('agenda.windows.destroy');
    });

    Route::middleware(Permission::middleware(Permission::OwnAppointmentsAssign))->group(function () {
        /* Legacy alias of POST /appointments (own agenda). */
        Route::post('/agenda/appointments', [AppointmentController::class, 'store'])->name('agenda.appointments.store');
    });

    Route::middleware(Permission::middleware(Permission::OwnAvailabilityProgram))->group(function () {
        /* d63: weekly schedule + exceptions. */
        Route::post('/agenda/rules', [WeeklyScheduleController::class, 'storeRule'])->name('agenda.rules.store');
        Route::put('/agenda/rules/{rule}', [WeeklyScheduleController::class, 'updateRule'])->whereNumber('rule')->name('agenda.rules.update');
        Route::delete('/agenda/rules/{rule}', [WeeklyScheduleController::class, 'destroyRule'])->whereNumber('rule')->name('agenda.rules.destroy');
        Route::post('/agenda/exceptions', [WeeklyScheduleController::class, 'storeException'])->name('agenda.exceptions.store');
        Route::put('/agenda/exceptions/{exception}', [WeeklyScheduleController::class, 'updateException'])->whereNumber('exception')->name('agenda.exceptions.update');
        Route::delete('/agenda/exceptions/{exception}', [WeeklyScheduleController::class, 'destroyException'])->whereNumber('exception')->name('agenda.exceptions.destroy');
    });

    Route::middleware(Permission::middleware(Permission::OwnPatientsLink))->group(function () {
        Route::get('/my-patients/candidates', [MyPatientsController::class, 'candidates'])->name('my-patients.candidates');
        Route::post('/my-patients', [MyPatientsController::class, 'store'])->name('my-patients.store');
    });

    Route::middleware(Permission::middleware(Permission::OwnAgendaSettingsUpdate))->group(function () {
        Route::patch('/agenda/settings', [ProfessionalAgendaSettingsController::class, 'update'])->name('agenda.settings.update');
    });

    Route::middleware(Permission::middleware(Permission::ProfessionalsCreate))->group(function () {
        Route::get('/professionals/create', [AdminProfessionalController::class, 'create'])->name('professionals.create');
        Route::post('/professionals', [AdminProfessionalController::class, 'store'])->name('professionals.store');
    });

    Route::middleware(Permission::middleware(Permission::AvailabilityCreate))->group(function () {
        Route::post('/professionals/{professional}/windows', [AdminProfessionalWindowController::class, 'store'])->name('professionals.windows.store');
    });

    Route::middleware(Permission::middleware(Permission::AvailabilityProgram))->group(function () {
        Route::post('/professionals/{professional}/rules', [WeeklyScheduleController::class, 'storeRule'])->whereNumber('professional')->name('professionals.rules.store');
        Route::put('/professionals/{professional}/rules/{rule}', [WeeklyScheduleController::class, 'updateRule'])->whereNumber(['professional', 'rule'])->name('professionals.rules.update');
        Route::delete('/professionals/{professional}/rules/{rule}', [WeeklyScheduleController::class, 'destroyRule'])->whereNumber(['professional', 'rule'])->name('professionals.rules.destroy');
        Route::post('/professionals/{professional}/exceptions', [WeeklyScheduleController::class, 'storeException'])->whereNumber('professional')->name('professionals.exceptions.store');
        Route::put('/professionals/{professional}/exceptions/{exception}', [WeeklyScheduleController::class, 'updateException'])->whereNumber(['professional', 'exception'])->name('professionals.exceptions.update');
        Route::delete('/professionals/{professional}/exceptions/{exception}', [WeeklyScheduleController::class, 'destroyException'])->whereNumber(['professional', 'exception'])->name('professionals.exceptions.destroy');
        Route::patch('/professionals/{professional}/agenda/settings', [ProfessionalAgendaSettingsController::class, 'updateFor'])->whereNumber('professional')->name('professionals.agenda.settings.update');
    });

    Route::middleware(Permission::middleware(Permission::AvailabilityDelete))->group(function () {
        Route::delete('/professionals/{professional}/windows/{window}', [AdminProfessionalWindowController::class, 'destroy'])
            ->whereNumber(['professional', 'window'])
            ->name('professionals.windows.destroy');
    });

    Route::middleware(Permission::middleware(Permission::PatientsLink))->group(function () {
        Route::post('/professionals/{professional}/patients', [AdminProfessionalPatientController::class, 'store'])->name('professionals.patients.store');
    });

    Route::middleware(Permission::middleware(Permission::SpecialtiesManage))->group(function () {
        Route::patch('/professionals/{professional}/specialties', [AdminProfessionalSpecialtyController::class, 'update'])->name('professionals.specialties.update');
        Route::post('/specialties', [AdminSpecialtyController::class, 'store'])->name('specialties.store');
        Route::patch('/specialties/{specialty}', [AdminSpecialtyController::class, 'update'])->name('specialties.update');
        Route::delete('/specialties/{specialty}', [AdminSpecialtyController::class, 'destroy'])->name('specialties.destroy');
    });

    Route::middleware(Permission::middleware(Permission::HealthInsurancesManage))->group(function () {
        Route::patch('/professionals/{professional}/health-insurances', [AdminProfessionalHealthInsuranceController::class, 'update'])->name('professionals.health-insurances.update');
        Route::post('/health-insurances', [AdminHealthInsuranceController::class, 'store'])->name('health-insurances.store');
        Route::patch('/health-insurances/{healthInsurance}', [AdminHealthInsuranceController::class, 'update'])->name('health-insurances.update');
        Route::delete('/health-insurances/{healthInsurance}', [AdminHealthInsuranceController::class, 'destroy'])->name('health-insurances.destroy');
        Route::patch('/patients/{patient}/health-insurance', [AdminPatientController::class, 'updateHealthInsurance'])
            ->whereNumber('patient')
            ->name('patients.health-insurance.update');
    });

    Route::middleware(Permission::middleware(Permission::PatientsCreate))->group(function () {
        Route::get('/patients/create', [AdminPatientController::class, 'create'])->name('patients.create');
        Route::post('/patients', [AdminPatientController::class, 'store'])->name('patients.store');
    });

    Route::middleware(Permission::middleware(Permission::AppointmentsCatalogView))->group(function () {
        Route::get('/professionals/{professional}/agenda', [ProfessionalSlotsController::class, 'agenda'])
            ->whereNumber('professional')
            ->name('professionals.agenda');
    });

    Route::middleware(Permission::middleware(Permission::PatientsCatalogView, Permission::OwnPatientsView))->group(function () {
        Route::get('/patients/{patient}', [PatientProfileController::class, 'show'])
            ->whereNumber('patient')
            ->name('patients.profile');
    });

    Route::middleware(Permission::middleware(Permission::PatientsCatalogView))->group(function () {
        /* d106: «Próximos» de un paciente, para el staff. */
        Route::get('/patients/{patient}/proximos', [PatientUpcomingController::class, 'forPatient'])
            ->whereNumber('patient')
            ->name('patients.upcoming');
        Route::get('/patients/{patient}/agenda', [AdminPatientController::class, 'agenda'])
            ->whereNumber('patient')
            ->name('patients.agenda');
    });

    Route::middleware(Permission::middleware(Permission::AdminsManage))->group(function () {
        Route::post('/admins', [AdminAdminController::class, 'store'])->name('admins.store');
    });

    /* d87: «Editar» in the fichas; who may edit whom is decided per request (`ProfileEditing`). */
    Route::middleware(Permission::middleware(Permission::ProfileBasicUpdate, Permission::ProfileSensitiveUpdate))->group(function () {
        Route::patch('/patients/{patient}/data', [PersonDataController::class, 'patient'])->whereNumber('patient')->name('patients.data.update');
        Route::patch('/professionals/{professional}/data', [PersonDataController::class, 'professional'])->whereNumber('professional')->name('professionals.data.update');
        Route::patch('/admins/{user}/data', [PersonDataController::class, 'staff'])->whereNumber('user')->name('admins.data.update');

        /* d88: resend the «creá tu contraseña» invitation (same hierarchy, checked in the controller). */
        /* d89: create the account of a chart without account (asks the email if missing) and invite. */
        Route::post('/patients/{patient}/account', [AdminAccountInvitationController::class, 'createPatientAccount'])->whereNumber('patient')->name('patients.account.store');
        Route::post('/patients/{patient}/invitation', [AdminAccountInvitationController::class, 'patient'])->whereNumber('patient')->name('patients.invitation.send');
        Route::post('/professionals/{professional}/invitation', [AdminAccountInvitationController::class, 'professional'])->whereNumber('professional')->name('professionals.invitation.send');
        Route::post('/admins/{user}/invitation', [AdminAccountInvitationController::class, 'staff'])->whereNumber('user')->name('admins.invitation.send');
    });

    Route::prefix('paciente')->name('patient.')->group(function () {
        Route::get('/', [PatientHomeController::class, 'index'])
            ->middleware(Permission::middleware(Permission::PortalHome))
            ->name('home');

        Route::middleware(Permission::middleware(Permission::AppointmentsBook))->group(function () {
            Route::get('/reserva', [BookingWizardController::class, 'index'])->name('book');
            Route::get('/reserva/listo/{appointment}', [PatientBookingDoneController::class, 'show'])
                ->whereNumber('appointment')
                ->name('book.done');
        });

        Route::middleware(Permission::middleware(Permission::OwnAppointmentsView))->group(function () {
            Route::get('/mis-turnos', [MyAppointmentsController::class, 'index'])->name('my-appointments');
            /* d106: turnos y cirugías futuros, juntos y sin filtros. */
            Route::get('/proximos', [PatientUpcomingController::class, 'own'])->name('upcoming');
            Route::get('/buscar/mis-turnos', [PatientSearchHubController::class, 'appointments'])->name('search.my-appointments');
            Route::get('/mis-turnos/historial', fn () => redirect()->route('patient.search.my-appointments'))->name('legacy.history.my-appointments');
            Route::get('/mis-turnos/{appointment}/calendario.ics', [PatientBookingDoneController::class, 'calendar'])
                ->whereNumber('appointment')
                ->name('my-appointments.calendar');
        });

        Route::middleware(Permission::middleware(Permission::OwnPatientSurgeriesView))->group(function () {
            Route::get('/buscar/mis-cirugias', [PatientSearchHubController::class, 'surgeries'])->name('search.my-surgeries');
        });

        Route::middleware(Permission::middleware(Permission::ProfessionalsBrowse))->group(function () {
            Route::get('/profesionales', [ProfessionalSearchController::class, 'index'])->name('professionals.index');
            Route::get('/profesionales/{professional}/horarios', [ProfessionalSlotsController::class, 'index'])->name('professionals.slots');
        });
    });

    Route::prefix('profesional')->name('professional.')->group(function () {
        Route::get('/', [ProfessionalHomeController::class, 'index'])
            ->middleware(Permission::middleware(Permission::PortalHome))
            ->name('home');

        Route::middleware(Permission::middleware(Permission::OwnAgendaView))->group(function () {
            Route::get('/agenda', [AgendaController::class, 'index'])->name('agenda');
            Route::get('/buscar/mis-turnos', ProfessionalAppointmentSearchController::class)
                ->name('search.my-appointments');
            Route::get('/historial/mis-turnos', fn (Request $request) => redirect()->route('professional.search.my-appointments', $request->query()))->name('legacy.history.my-appointments');
        });


        Route::middleware(Permission::middleware(Permission::OwnPatientsView))->group(function () {
            Route::get('/mis-pacientes', [MyPatientsController::class, 'index'])->name('my-patients.index');
        });

        Route::middleware(Permission::middleware(Permission::OwnAgendaSettingsUpdate))->group(function () {
            /* Legacy: agenda settings live in «Configurar horarios › Configurar agenda» (d91). */
            Route::get('/configuracion/agenda', fn () => redirect()->route('professional.agenda', ['seccion' => 'agenda']))->name('settings.agenda.edit');
        });

        Route::middleware(Permission::middleware(Permission::OwnSurgeriesView))->group(function () {
            Route::get('/buscar/mis-cirugias', [ProfessionalSurgeryController::class, 'search'])
                ->name('search.my-surgeries');
            Route::get('/historial/mis-cirugias', fn (Request $request) => redirect()->route('professional.search.my-surgeries', $request->query()))->name('legacy.history.my-surgeries');
            Route::get('/cirugias', [ProfessionalSurgeryController::class, 'index'])->name('surgeries.index');
        });

        Route::middleware(Permission::middleware(Permission::OwnSurgeriesCreate))->group(function () {
            Route::get('/cirugias/crear', [ProfessionalSurgeryController::class, 'create'])->name('surgeries.create');
            Route::post('/cirugias', [ProfessionalSurgeryController::class, 'store'])->name('surgeries.store');
            Route::get('/cirugias/pacientes', [ProfessionalSurgeryController::class, 'patients'])->name('surgeries.patients');
        });

        Route::middleware(Permission::middleware(Permission::OwnSurgeriesSchedule))->group(function () {
            Route::get('/cirugias/{surgery}/programar', [ProfessionalSurgeryController::class, 'schedule'])->name('surgeries.schedule');
            Route::post('/cirugias/{surgery}/programar', [ProfessionalSurgeryController::class, 'storeSchedule'])->name('surgeries.schedule.store');
        });
    });

    Route::prefix('admin')->name('admin.')->group(function () {
        Route::get('/', [AdminHomeController::class, 'index'])
            ->middleware(Permission::middleware(Permission::StaffHome))
            ->name('home');

        Route::middleware(Permission::middleware(Permission::AppointmentsCatalogView))->group(function () {
            Route::get('/buscar/turnos', [AdminAppointmentController::class, 'index'])->name('search.appointments');
            Route::get('/historial/turnos', fn (Request $request) => redirect()->route('admin.search.appointments', $request->query()))->name('legacy.history.appointments');
            Route::get('/reservas', fn () => redirect()->route('admin.search.appointments'))->name('appointments.index');
            Route::get('/profesionales/{professional}/agenda', [AdminProfessionalAgendaController::class, 'show'])
                ->whereNumber('professional')
                ->name('professionals.agenda');
        });

        Route::middleware(Permission::middleware(Permission::SurgeriesCatalogView))->group(function () {
            Route::get('/buscar/cirugias', [AdminSurgeryController::class, 'search'])->name('search.surgeries');
            Route::get('/historial/cirugias', fn (Request $request) => redirect()->route('admin.search.surgeries', $request->query()))->name('legacy.history.surgeries');
            Route::get('/cirugias', [AdminSurgeryController::class, 'index'])->name('surgeries.index');
            Route::get('/cirugias/calendario', [AdminSurgeryController::class, 'calendar'])->name('surgeries.calendar');
        });

        Route::middleware(Permission::middleware(Permission::SurgeriesCreate))->group(function () {
            Route::get('/cirugias/crear', [AdminSurgeryController::class, 'create'])->name('surgeries.create');
            Route::post('/cirugias', [AdminSurgeryController::class, 'store'])->name('surgeries.store');
            Route::get('/cirugias/pacientes', [AdminSurgeryController::class, 'patients'])->name('surgeries.patients');
        });

        Route::middleware(Permission::middleware(Permission::SurgeriesRequest))->group(function () {
            Route::post('/cirugias/{surgery}/solicitar', [AdminSurgeryController::class, 'markRequested'])->name('surgeries.request');
        });

        Route::middleware(Permission::middleware(Permission::SurgeriesApprove))->group(function () {
            Route::post('/cirugias/{surgery}/aprobar', [AdminSurgeryController::class, 'approve'])->name('surgeries.approve');
        });

        Route::middleware(Permission::middleware(Permission::SurgeriesSchedule))->group(function () {
            Route::get('/cirugias/{surgery}/programar', [AdminSurgeryController::class, 'schedule'])->name('surgeries.schedule');
            Route::post('/cirugias/{surgery}/programar', [AdminSurgeryController::class, 'storeSchedule'])->name('surgeries.schedule.store');
        });

        Route::middleware(Permission::middleware(Permission::ProfessionalsCatalogView))->group(function () {
            Route::get('/profesionales', [AdminProfessionalController::class, 'index'])->name('professionals.index');
        });

        Route::middleware(Permission::middleware(Permission::AdminsManage))->group(function () {
            Route::get('/administradores', [AdminAdminController::class, 'index'])->name('admins.index');
            Route::get('/administradores/crear', [AdminAdminController::class, 'create'])->name('admins.create');
        });

        Route::middleware(Permission::middleware(Permission::PatientsCatalogView))->group(function () {
            Route::get('/pacientes', [AdminPatientController::class, 'index'])->name('patients.index');
        });

        Route::middleware(Permission::middleware(Permission::SpecialtiesManage))->group(function () {
            Route::get('/configuracion', [AdminSettingsController::class, 'index'])->name('settings.index');
            Route::get('/configuracion/especialidades', [AdminSpecialtyController::class, 'index'])->name('settings.specialties.index');
            Route::get('/configuracion/especialidades/crear', [AdminSpecialtyController::class, 'create'])->name('settings.specialties.create');
            Route::get('/configuracion/especialidades/{specialty}/editar', [AdminSpecialtyController::class, 'edit'])->name('settings.specialties.edit');
        });

        Route::middleware(Permission::middleware(Permission::ClinicManage))->group(function () {
            Route::get('/configuracion/sanatorio', [AdminClinicScheduleController::class, 'edit'])->name('settings.clinic.edit');
            Route::patch('/configuracion/sanatorio', [AdminClinicScheduleController::class, 'update'])->name('settings.clinic.update');
            Route::post('/configuracion/sanatorio/excepciones', [AdminClinicScheduleController::class, 'storeException'])->name('settings.clinic.exceptions.store');
            Route::delete('/configuracion/sanatorio/excepciones/{clinicScheduleException}', [AdminClinicScheduleController::class, 'destroyException'])->name('settings.clinic.exceptions.destroy');
        });

        Route::middleware(Permission::middleware(Permission::NotificationsManage))->group(function () {
            Route::get('/configuracion/notificaciones', [AdminNotificationSettingsController::class, 'edit'])->name('settings.notifications.edit');
            Route::patch('/configuracion/notificaciones', [AdminNotificationSettingsController::class, 'update'])->name('settings.notifications.update');
            Route::patch('/configuracion/notificaciones/horarios', [AdminNotificationSettingsController::class, 'updateReminderHours'])->name('settings.notifications.hours');
        });

        Route::middleware(Permission::middleware(Permission::HealthInsurancesManage))->group(function () {
            Route::get('/configuracion/obras-sociales', [AdminHealthInsuranceController::class, 'index'])->name('settings.health-insurances.index');
            Route::get('/configuracion/obras-sociales/crear', [AdminHealthInsuranceController::class, 'create'])->name('settings.health-insurances.create');
            Route::get('/configuracion/obras-sociales/{healthInsurance}/editar', [AdminHealthInsuranceController::class, 'edit'])->name('settings.health-insurances.edit');
            Route::get('/profesionales/{professional}/obras-sociales', [ProfessionalProfileController::class, 'healthInsurances'])->name('professionals.health-insurances');
        });
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
