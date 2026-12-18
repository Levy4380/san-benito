# Mapa del repo

Rutas relativas a la raíz. Backend: Controllers finos → `app/Services/` → Eloquent (D2). JS en `resources/js/`. Reglas del tema: `agents/business/<tema>.md`.

## Áreas

| Área | Dónde | Doc |
|---|---|---|
| Buscadores y paso previo («¿Cómo querés buscar?») | `Components/Search/` (`SearchCriteria`, `CriterionCatalog`, `catalogCriteria`, `SurgerySearchPanel`), `lib/clinico-control.ts` (`choiceTileClass`: opciones = botones, no cards), `Components/Common/StepPills.tsx`; páginas `Patient/AppointmentSearch`, `Professional/AppointmentSearch`, `Patient/SurgerySearch`; back `PatientSearchController`, `Patient/SearchController`, `Professional/AppointmentSearchController`, `Support/SearchCriteria.php`, `ProfessionalSearchService` | d79, d81, d83 (`pages.md`) |
| Tablas, fichas y drawers | `Components/Surfaces/` (`DataTable` con `TableRowActions` Info/Acciones, `Catalog`, `Filters`, `Pagination`), `Components/Patients/`, `Components/Professionals/`, `Components/Feedback/` (modales/drawer) | d75, d76, d80; `frontend/lists.md`, `frontend/dialogs.md` |
| Agenda y horarios | `Components/Agenda/` (`Agenda`, `WeekAgenda`, `SchedulePanels` = bloques reutilizables también en Sanatorio), `Components/Calendar/`; back `AgendaController`, `AvailabilityWindowController`, `WeeklyScheduleController`, `Admin/ClinicScheduleController`, `Services/{Agenda,Availability,AvailabilityWindow,WeeklySchedule,ClinicSchedule,SlotOptions}Service.php` | d82; `business/availability.md`, `frontend/calendar.md` |
| Turnos / reserva | `BookingWizardController`, `AppointmentController`, `AppointmentReschedule/Cancellation/AttendanceController`, `MyAppointmentsController`; `Services/{AppointmentBooking,Appointment,BookingWizard,AdminAppointment}Service.php`; `Components/Booking/`, `Pages/Patient/Book.tsx`; «Próximos» (turnos + cirugías futuros): `PatientUpcomingController`, `Pages/Patient/Upcoming.tsx` | `business/appointments.md`, d77, d106 |
| Cirugías | `Admin/SurgeryController`, `Professional/SurgeryController`, `SurgeryAttendanceController`; `Services/{Surgery,AdminSurgery}Service.php`, `Policies/SurgeryPolicy.php`; `Components/Surgeries/`, `lib/surgery.ts` | `business/surgeries.md`, d85 |
| Perfil y permisos | `app/Enums/Permission.php` (permisos), `Services/PermissionSyncService.php`, `database/seeders/RoleSeeder.php`, `Support/ProfileEditing.php`, `PatientProfileController`, `ProfessionalProfileController`, `PersonDataController`, `Settings/ProfileController`; front `lib/permissions.ts`, `Pages/Settings/Profile.tsx` | d87; `business/permissions.md` |
| Cuentas / usuarios | `Auth/*`, `Services/AdminUserService.php`, `Admin/AdminController`, `Support/{LocalDemoAccounts,RoleRedirector}.php`, `Pages/Admin/Admins.tsx` | d13, d14; `business/patients.md`, `business/staff.md` |
| Pacientes / profesionales / obras sociales | `Services/{Patient,Professional,ProfessionalPatient,HealthInsurance,Specialty}Service.php`, `Admin/{Patient,Professional,HealthInsurance,Specialty}Controller` | d86; `business/{patients,professionals,health-insurances}.md` |
| Notificaciones por mail | `Notifications/{PortalNotification,SurgeryRequested,SurgeryApproved,AppointmentConfirmed,AppointmentReminder,SurgeryReminder}.php`, `Services/ReminderService.php`, `Console/Commands/SendRemindersCommand.php` (cron cada hora en `routes/console.php`; horas en `notification_settings.send_hours`), `Enums/NotificationType.php`, `Services/NotificationPreferences.php`, `Admin/NotificationSettingsController`, `Settings/NotificationPreferenceController`; front `Pages/Admin/Notifications.tsx`, `Components/Form/Switch.tsx`, sección en `Pages/Settings/Profile.tsx` | d110, d111; `business/notifications.md` |
| Layout y navegación | `Layouts/AuthenticatedLayout.tsx`, `Components/Layout/{Sidebar,BottomNav,Topbar}`, `lib/{nav,product-layout,mobile-chrome}.ts` | `frontend/layout.md` |
| Rutas | `routes/{web,auth,settings}.php` | `business/routes.md` |
| Decisiones (dNN) | `agents/business/decisions.md` (índice), texto en el archivo del tema | — |
| Requisitos del sanatorio | `docs/` | — |

## Tests (PHPUnit/Pest en `tests/Feature/`; los agentes los escriben pero no los corren)

Correr con `./vendor/bin/sail artisan test --filter=<Clase>`. Referencia: `business/tests.md`.

| Área | `--filter` |
|---|---|
| Buscadores | `PatientSearchTest`, `SearchHardeningTest`, `ProfessionalAppointmentSearchTest`, `MyPatientsFiltersTest`, `AdminCatalogFiltersTest` |
| Tablas / listados | `PaginatedListingsTest`, `AdminPatientsDirectoryTest` |
| Agenda y horarios | `AgendaMonthTest`, `AgendaWeekAndSurgeryClashTest`, `AgendaAssignModalTest`, `WeeklyScheduleTest`, `ClinicScheduleTest`, `ProfessionalSlotsTimelineTest` |
| Turnos / reserva | `BookingFlowTest`, `PatientUpcomingTest`, `UnifiedBookingTest`, `BookingCoverageTest`, `RescheduleTest`, `AppointmentAttendanceTest`, `AdminAssignAppointmentTest` |
| Cirugías | `AdminSurgeriesTest`, `ProfessionalSurgeriesTest`, `SurgeryAttendanceTest`, `PatientAgendaSurgeriesTest` |
| Perfil y permisos | `PersonDataEditingTest`, `PermissionAuthorizationTest`, `SobreturnoPermissionsTest`, `SyncPermissionsCommandTest`, `Settings` |
| Cuentas | `Auth`, `CreateSuperAdminCommandTest`, `ProfessionalWithoutAccountTest`, `PatientChartWithoutAccountTest` |
| Notificaciones | `NotificationsTest`, `RemindersTest` |
| Requisitos / seeds | `ProductRequirementsTest`, `StagingSeederTest` |

## Gotchas

- **Tailwind v4:** los tokens `--duration-*` de `@theme` NO generan utilidad (`duration-short` no existe): usar `duration-[Nms]`. `--ease-*` sí funciona.
- **`tsc --noEmit`** muestra 3 errores preexistentes (ziggy-js desde `vendor/`, `session-guard.ts`): no son regresiones.
- **Layout persistente de Inertia** (`app.tsx`): Sidebar/BottomNav conservan el DOM entre páginas. Una página nueva solo recibe el layout de la app si su nombre está en `PRODUCT_PAGES` (`lib/product-layout.ts`).
- **Numerar decisiones:** antes de elegir `dNN`, mirar `decisions.md` en `origin/staging` y los PRs abiertos (`gh api repos/Levy4380/san-benito/pulls`); rechequear antes de abrir el PR. Dos hilos chocaron en d83.
