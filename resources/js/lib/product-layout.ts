const PRODUCT_PAGES = new Set([
    'Patient/Home',
    'Patient/Book',
    'Patient/Upcoming',
    'Patient/BookDone',
    'Professional/Home',
    'Professional/Agenda',
    'Professional/MyPatients',
    'Professional/AppointmentSearch',
    'Professional/Surgeries',
    'Professional/SurgeryCalendar',
    'Professionals/Index',
    'Professionals/Slots',
    'Appointments/Index',
    'Patient/AppointmentSearch',
    'Patient/SurgerySearch',
    'Settings/Profile',
    'Settings/Password',
    'Admin/Home',
    'Admin/Appointments',
    'Admin/Surgeries',
    'Admin/SurgeryCalendar',
    'Admin/Professionals',
    'Admin/Patients',
    'Admin/Admins',
    'Admin/AdminCreate',
    'Admin/Settings',
    'Admin/Clinic',
    'Admin/Notifications',
    'Admin/Specialties',
    'Admin/SpecialtyEdit',
    'Admin/HealthInsurances',
    'Admin/HealthInsuranceEdit',
]);

const HOME_PAGES = new Set(['Patient/Home', 'Professional/Home', 'Admin/Home']);

export function isProductPage(name: string): boolean {
    return PRODUCT_PAGES.has(name);
}

export function isHomePage(name: string): boolean {
    return HOME_PAGES.has(name);
}
