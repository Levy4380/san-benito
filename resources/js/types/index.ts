export type RoleName = 'patient' | 'professional' | 'admin' | 'super_admin';

export type ToastVariant = 'ok' | 'warn' | 'info';

export type AuthUser = {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    roles: RoleName[];
    permissions: string[];
    professional_id: number | null;
};

export type SurgeryNavCounts = {
    pending: number;
    requested: number;
    approved: number;
};

export type ClinicException = {
    id: number;
    /** Y-m-d */
    date: string;
    closed: boolean;
    /** Envelope: first opening and last closing. */
    opensAt: string | null;
    closesAt: string | null;
    /** Franjas of an «otro horario» exception; empty when closed (d94). */
    ranges: { start: string; end: string }[];
    label: string | null;
};

export type ClinicSchedule = {
    /** ISO-8601: 1 = lunes … 7 = domingo */
    openDays: number[];
    /** Envelope: first opening and last closing. */
    opensAt: string;
    closesAt: string;
    /** Franjas of every open day (d94). */
    ranges: { start: string; end: string }[];
    exceptions: ClinicException[];
};

export type SharedData = {
    name: string;
    auth: { user: AuthUser | null };
    flash: { toast: { message: string; variant: ToastVariant } | null };
    surgeryNavCounts?: SurgeryNavCounts | null;
    clinic?: ClinicSchedule;
    errors?: Record<string, string | string[]>;
    [key: string]: unknown;
};

export type Specialty = {
    id: number;
    name: string;
};

export type HealthInsurance = {
    id: number;
    name: string;
};

export type ProfessionalGender = 'female' | 'male';

export type ProfessionalDegree = 'doctor' | 'licentiate';

export type ProfessionalRecord = {
    id: number;
    user_id: number | null;
    name: string;
    /** d55: título + nombre, e.g. "Dra. Videla Lynch Ángeles". Use it wherever the professional is shown. */
    display_name: string;
    title: string;
    email: string | null;
    phone: string | null;
    /** Only in the staff catalog (hidden elsewhere). */
    dni?: string | null;
    gender: ProfessionalGender;
    degree: ProfessionalDegree;
    has_account: boolean;
    /** d88: staff catalog only; the account has no password yet. */
    invitation_pending?: boolean;
    license_number: string;
    slot_duration_minutes: number;
    /** d91: how many of the earliest free slots of each day patients see. */
    patient_visible_slots: number;
    booking_horizon_days: number;
    specialties: Specialty[];
    health_insurances?: HealthInsurance[];
};

export type PatientRecord = {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    dni: string;
    birth_date: string;
    address: string | null;
    affiliate_number: string | null;
    health_insurance: string | null;
    user: { id: number; name: string; email: string; phone: string | null; invitation_pending?: boolean } | null;
};

export type Slot = {
    starts_at: string;
    ends_at: string;
};

export type AppointmentAttendance = 'attended' | 'absent';

/** `scheduled` / `past` derive from `starts_at` (+24h grace); `attended` / `absent` are the explicit mark. */
export type AppointmentStatusName = 'scheduled' | 'past' | AppointmentAttendance;

export type AppointmentRecord = {
    id: number;
    professional_id: number;
    patient_id: number;
    specialty_id: number;
    starts_at: string;
    ends_at: string;
    attendance: AppointmentAttendance | null;
    status: AppointmentStatusName;
    professional?: ProfessionalRecord;
    patient?: PatientRecord;
    specialty?: Specialty;
    /** d40: obra social of the booking; null = Particular. */
    health_insurance?: { id: number; name: string } | null;
};

export type SurgeryStatusName = 'pending' | 'requested' | 'to_schedule' | 'scheduled';

export type SurgerySection = 'pending' | 'requested' | 'approved' | 'search';

export type SurgeryRecord = {
    id: number;
    patient_id: number;
    professional_id: number;
    health_insurance_id: number | null;
    requested_by_user_id: number;
    status: SurgeryStatusName;
    process?: string | null;
    /** Internal (d108): absent for the patient. */
    codes?: string[] | null;
    /** Internal (d108): absent for the patient. */
    note?: string | null;
    starts_at: string | null;
    ends_at: string | null;
    /** Explicit mark on a scheduled surgery that already started (d52). */
    attendance: AppointmentAttendance | null;
    opens_scheduled_group?: boolean;
    patient?: PatientRecord;
    professional?: ProfessionalRecord;
    health_insurance?: HealthInsurance | null;
};

export type AvailabilityWindowRecord = {
    /** Absent on a computed franja (weekly schedule, d63); present on a stored one (sobreturno). */
    id?: number;
    source?: 'rule' | 'puntual';
    professional_id: number;
    starts_at: string;
    ends_at: string;
};

/** Laravel `LengthAwarePaginator` as Inertia serializes it (only the fields the UI reads). */
export type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
};
