<?php

namespace Database\Seeders;

use App\Enums\AppointmentAttendance;
use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Enums\SurgeryStatus;
use App\Models\AvailabilityException;
use App\Models\AvailabilityRule;
use App\Models\HealthInsurance;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Specialty;
use App\Models\Surgery;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Realistic test data for staging, built from the sanatorio's own lists (docs/servicios-y-staff-actualizado.md,
 * docs/obras-sociales.md, docs/datos-pacientes.md, docs/datos-profesionales.md).
 *
 *   php artisan db:seed --class=StagingSeeder --force
 *
 * - Catalog: the 20 services as specialties and the 14 obras sociales (firstOrCreate; nothing is renamed or removed).
 * - The 29 professionals of the staff list, each with a weekly schedule (d63) and obras sociales; four have an account.
 * - 80 patients without Faker (production installs skip dev dependencies), six with an account.
 * - Exceptions: past sick leave, upcoming vacation and congress (their reservations land in «Turnos a reprogramar»),
 *   a partial «no atiende» and an «otro horario» day.
 * - Reservations from 5 weeks back to 5 weeks ahead, past ones with attendance marks, plus two «Fuera del horario».
 * - Surgeries in every state; scheduled ones never overlap each other nor their professional's reservations (d47, d61).
 *
 * Idempotent: if any professional of the list is already loaded (by name or the first license) it does nothing. Accounts use the password `password`.
 * Dates are relative to the day it runs.
 */
class StagingSeeder extends Seeder
{
    public const MARKER_LICENSE = 'MP-15001';

    private const PASSWORD = 'password';

    private const EMAIL_DOMAIN = 'sanbenito.test';

    private const DAYS_BACK = 35;

    private const DAYS_AHEAD = 35;

    /** The 20 services of the staff list, in its order. Existing names are reused (case-insensitive collation). */
    public const SPECIALTIES = [
        'Anestesiología',
        'Clínica Médica',
        'Cirugía General',
        'Cirugía Estética Reconstructiva',
        'Gineco-obstetricia',
        'Traumatología y Ortopedia',
        'Cardiología',
        'Pediatría',
        'Otorrinolaringología',
        'Psicología',
        'Psiquiatría',
        'Nutrición',
        'Urología',
        'Gastroenterología',
        'Kinesiología',
        'Médico',
        'Ecografía',
        'Radiografía',
        'Tomografía',
        'Hemodinamia',
    ];

    /** The 14 obras sociales (Particular is not a row, d40). */
    public const HEALTH_INSURANCES = [
        'PAMI',
        'Caja de Servicios Sociales',
        'Camioneros',
        'Sindicato de Empleados de Comercio',
        'OSUTHGRA',
        'OSDEPYM',
        'SMATA',
        'OSPE',
        'IOSFA',
        'DASUTEN',
        'Sanos Salud',
        'OSYC',
        'OSPRERA',
        'Obra Social del Personal de Farmacia',
    ];

    /**
     * key => [name, gender, degree, specialties, slot minutes, rules [[weekdays, [[start, end], …]], …], account, surgeon].
     *
     * @var array<string, array{0: string, 1: string, 2: string, 3: list<string>, 4: int, 5: list<array{0: list<int>, 1: list<array{0: string, 1: string}>}>, 6: bool, 7: bool}>
     */
    private const PROFESSIONALS = [
        'lagrana_r' => ['Ricardo Lagraña', 'male', 'doctor', ['Anestesiología'], 30, [[[2, 4], [['14:00', '17:00']]]], false, false],
        'rojo' => ['Sabrina Rojo', 'female', 'doctor', ['Clínica Médica'], 20, [[[1, 3, 5], [['08:00', '12:00']]], [[2, 4], [['15:00', '19:00']]]], true, false],
        'becerra' => ['Johanna Becerra', 'female', 'doctor', ['Clínica Médica'], 20, [[[1, 2, 3, 4, 5], [['14:00', '18:00']]]], false, false],
        'morinigo' => ['Sebastián Morinigo', 'male', 'doctor', ['Clínica Médica'], 15, [[[2, 4], [['08:00', '12:00']]], [[6], [['09:00', '12:00']]]], false, false],
        'heredia' => ['Roberto Heredia', 'male', 'doctor', ['Clínica Médica'], 20, [[[1, 3], [['09:00', '13:00'], ['16:00', '19:00']]]], false, false],
        'rios' => ['Miguel Ríos', 'male', 'doctor', ['Cirugía General'], 20, [[[1, 3], [['15:00', '19:00']]]], false, true],
        'tripputi' => ['Mario Tripputi', 'male', 'doctor', ['Cirugía General'], 20, [[[2, 5], [['15:00', '18:00']]]], false, true],
        'ladera' => ['Rodrigo Ladera', 'male', 'doctor', ['Cirugía Estética Reconstructiva'], 30, [[[3], [['14:00', '18:00']]]], false, true],
        'leguizamon' => ['Aldo Leguizamón', 'male', 'doctor', ['Cirugía Estética Reconstructiva'], 30, [[[4], [['15:00', '19:00']]]], false, true],
        'marifil' => ['Daiana Marifil', 'female', 'doctor', ['Gineco-obstetricia'], 20, [[[1, 3, 5], [['08:00', '12:00']]]], true, true],
        'paredes' => ['Coralia Paredes', 'female', 'doctor', ['Gineco-obstetricia'], 20, [[[2, 4], [['14:00', '18:00']]]], false, true],
        'rainaudi' => ['Pablo Rainaudi', 'male', 'doctor', ['Traumatología y Ortopedia'], 15, [[[1, 3], [['14:00', '18:00']]]], false, true],
        'ham' => ['Claudio Ham', 'male', 'doctor', ['Traumatología y Ortopedia'], 15, [[[2, 4], [['08:00', '12:00']]]], false, true],
        'sambran_p' => ['Pablo Sambran', 'male', 'doctor', ['Traumatología y Ortopedia'], 15, [[[1, 5], [['08:00', '11:00']]]], false, true],
        'sambran_m' => ['Matías Sambran', 'male', 'doctor', ['Traumatología y Ortopedia'], 15, [[[3, 5], [['15:00', '19:00']]]], false, true],
        'videla' => ['Ángeles Videla Lynch', 'female', 'doctor', ['Cardiología', 'Hemodinamia'], 20, [[[1, 2, 3, 4], [['08:00', '12:00']]]], true, false],
        'serrano' => ['Facundo Serrano', 'male', 'doctor', ['Otorrinolaringología'], 20, [[[2, 4], [['09:00', '13:00']]], [[5], [['15:00', '18:00']]]], false, false],
        'gagna' => ['Evangelina Gagna', 'female', 'licentiate', ['Psicología'], 60, [[[1, 3], [['14:00', '20:00']]]], true, false],
        'luna' => ['Matías Luna', 'male', 'licentiate', ['Psicología'], 60, [[[2, 4], [['09:00', '13:00']]], [[5], [['14:00', '18:00']]]], false, false],
        'pires' => ['Iván Pires', 'male', 'licentiate', ['Psicología'], 60, [[[1, 2, 3], [['16:00', '20:00']]]], false, false],
        'ghiano' => ['Osvaldo Ghiano', 'male', 'doctor', ['Psiquiatría'], 30, [[[2, 4], [['15:00', '19:00']]]], false, false],
        'beramendi' => ['Constanza Beramendi', 'female', 'licentiate', ['Nutrición'], 30, [[[1, 3], [['08:00', '12:00']]]], false, false],
        'pissani' => ['Marina Pissani', 'female', 'licentiate', ['Nutrición'], 30, [[[2, 4], [['14:00', '18:00']]]], false, false],
        'anes' => ['Noelia Anes', 'female', 'licentiate', ['Nutrición'], 30, [[[5], [['08:00', '13:00']]]], false, false],
        'larcade' => ['Raúl Federico Larcade', 'male', 'doctor', ['Urología'], 20, [[[1, 4], [['15:00', '19:00']]]], false, true],
        'rebay' => ['Mercedes Rebay', 'female', 'doctor', ['Gastroenterología'], 20, [[[2, 3], [['08:00', '12:00']]]], false, false],
        'martinez' => ['María Martínez', 'female', 'licentiate', ['Kinesiología'], 30, [[[1, 2, 3, 4, 5], [['08:00', '12:00']]]], false, false],
        'corbalana' => ['Anahí Corbalana', 'female', 'licentiate', ['Kinesiología'], 30, [[[1, 2, 3, 4, 5], [['14:00', '18:00']]]], false, false],
        'lagrana_i' => ['Iván Santino Lagraña', 'male', 'doctor', ['Médico'], 20, [[[6, 7], [['09:00', '13:00']]]], false, false],
    ];

    private const FEMALE_NAMES = ['María', 'Ana', 'Lucía', 'Florencia', 'Camila', 'Valentina', 'Agustina', 'Julieta', 'Carolina', 'Romina', 'Silvia', 'Graciela', 'Norma', 'Marta', 'Mónica', 'Laura', 'Paula', 'Daniela', 'Gabriela', 'Sofía', 'Martina', 'Milagros', 'Rocío', 'Celeste', 'Beatriz', 'Elena', 'Rosa', 'Alicia', 'Verónica', 'Natalia'];

    private const MALE_NAMES = ['Juan', 'José', 'Carlos', 'Jorge', 'Luis', 'Miguel', 'Diego', 'Martín', 'Lucas', 'Matías', 'Nicolás', 'Facundo', 'Gonzalo', 'Federico', 'Ezequiel', 'Rodrigo', 'Hernán', 'Sergio', 'Daniel', 'Alberto', 'Héctor', 'Rubén', 'Oscar', 'Ramón', 'Tomás', 'Santiago', 'Joaquín', 'Bautista', 'Franco', 'Leandro'];

    private const SURNAMES = ['González', 'Rodríguez', 'Fernández', 'López', 'Martínez', 'Díaz', 'Pérez', 'Sánchez', 'Romero', 'Sosa', 'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Suárez', 'Herrera', 'Aguirre', 'Giménez', 'Gutiérrez', 'Pereyra', 'Molina', 'Castro', 'Ortiz', 'Silva', 'Núñez', 'Luna', 'Juárez', 'Cabrera', 'Ríos', 'Morales', 'Godoy', 'Moreno', 'Ferreyra', 'Domínguez', 'Carrizo', 'Peralta', 'Castillo', 'Ledesma', 'Quiroga', 'Vega', 'Vera', 'Muñoz', 'Ojeda', 'Ponce', 'Villalba', 'Cardozo'];

    private const STREETS = ['Av. San Martín', 'Belgrano', 'Mitre', 'Sarmiento', 'Rivadavia', 'Av. Libertador', '25 de Mayo', '9 de Julio', 'Moreno', 'Urquiza', 'Alem', 'Av. Roca', 'Saavedra', 'Lavalle', 'Pellegrini', 'Italia', 'España', 'Brown', 'Colón', 'Güemes'];

    private const SURGERY_NOTES = [
        'Colecistectomía laparoscópica.',
        'Hernioplastia inguinal derecha.',
        'Artroscopia de rodilla izquierda.',
        'Reemplazo total de cadera.',
        'Osteosíntesis de radio distal.',
        'Cesárea programada.',
        'Histerectomía laparoscópica.',
        'Resección transuretral de próstata.',
        'Abdominoplastia.',
        'Reconstrucción mamaria.',
        'Apendicectomía.',
        'Liberación de túnel carpiano.',
    ];

    private Carbon $today;

    /** @var array<string, int> */
    private array $specialtyIds = [];

    /** @var list<int> */
    private array $insuranceIds = [];

    /** @var array<string, Professional> */
    private array $professionals = [];

    /** @var array<string, list<int>> professional key => accepted obra ids */
    private array $accepts = [];

    /** @var list<array{id: int, insurance: int|null, age: int}> */
    private array $patients = [];

    /** @var array<string, list<array{0: list<int>, 1: list<array{0: string, 1: string}>}>> */
    private array $rules = [];

    /** @var array<string, list<array{from: string, to: string, mode: string, all_day: bool, opens: string|null, closes: string|null, reason: string|null, strands: bool}>> */
    private array $exceptions = [];

    /** @var array<string, true> "patientId|Y-m-d H:i" */
    private array $patientBusy = [];

    /** @var array<string, list<array{0: Carbon, 1: Carbon}>> professional key => booked intervals */
    private array $booked = [];

    public function run(): void
    {
        $names = array_column(self::PROFESSIONALS, 0);

        if (Professional::query()->where('license_number', self::MARKER_LICENSE)->orWhereIn('name', $names)->exists()) {
            $this->command?->warn('StagingSeeder: el staff del sanatorio ya está cargado, se omite.');

            return;
        }

        $this->call(RoleSeeder::class);

        mt_srand(20261203);
        $this->today = now()->startOfDay();

        DB::transaction(function (): void {
            $this->seedCatalog();
            $staff = $this->seedStaffAccount();
            $this->seedProfessionals();
            $this->seedPatients();
            $this->seedExceptions();
            $this->seedAppointments();
            $this->seedOutsideScheduleAppointments();
            $this->seedSurgeries($staff);
        });

        $this->command?->info('StagingSeeder: listo.');
    }

    private function seedCatalog(): void
    {
        foreach (self::SPECIALTIES as $name) {
            $this->specialtyIds[$name] = Specialty::query()->firstOrCreate(['name' => $name])->id;
        }

        foreach (self::HEALTH_INSURANCES as $name) {
            $this->insuranceIds[] = HealthInsurance::query()->firstOrCreate(['name' => $name])->id;
        }
    }

    /** Requester of the surgeries (`requested_by_user_id` is required). */
    private function seedStaffAccount(): User
    {
        $user = User::query()->firstOrCreate(
            ['email' => 'secretaria@'.self::EMAIL_DOMAIN],
            ['name' => 'Secretaría San Benito', 'password' => Hash::make(self::PASSWORD)],
        );
        $user->assignRole('admin');

        return $user;
    }

    private function seedProfessionals(): void
    {
        $password = Hash::make(self::PASSWORD);
        $index = 0;

        foreach (self::PROFESSIONALS as $key => [$name, $gender, $degree, $specialties, $slot, $rules, $account]) {
            $index++;
            $email = $key === 'videla' ? 'angeles.videla@'.self::EMAIL_DOMAIN : $this->emailFor($name);
            $phone = $this->phone();
            $user = null;

            if ($account) {
                $user = User::query()->firstOrCreate(
                    ['email' => $email],
                    ['name' => $name, 'phone' => $phone, 'password' => $password],
                );
                $user->assignRole('professional');
            }

            $professional = Professional::query()->create([
                'user_id' => $user?->id,
                'name' => $name,
                'email' => $email,
                'phone' => $phone,
                'dni' => (string) mt_rand(18_000_000, 36_000_000),
                'gender' => ProfessionalGender::from($gender),
                'degree' => ProfessionalDegree::from($degree),
                'license_number' => sprintf('MP-%d', 15000 + $index),
                'slot_duration_minutes' => $slot,
            ]);

            $professional->specialties()->sync(array_map(fn (string $specialty) => $this->specialtyIds[$specialty], $specialties));

            /* Most work with every obra social; some leave a few out so coverage differs between professionals. */
            $this->accepts[$key] = array_values(array_filter(
                $this->insuranceIds,
                fn (int $id, int $position) => ($position + $index) % 5 !== 0 || $position === 0,
                ARRAY_FILTER_USE_BOTH,
            ));
            $professional->healthInsurances()->sync($this->accepts[$key]);

            foreach ($rules as [$weekdays, $ranges]) {
                AvailabilityRule::query()->create([
                    'professional_id' => $professional->id,
                    'weekdays' => $weekdays,
                    'ranges' => array_map(fn (array $range) => ['start' => $range[0], 'end' => $range[1]], $ranges),
                ]);
            }

            $this->professionals[$key] = $professional;
            $this->rules[$key] = $rules;
            $this->exceptions[$key] = [];
            $this->booked[$key] = [];
        }
    }

    private function seedPatients(): void
    {
        $password = Hash::make(self::PASSWORD);
        $usedEmails = [];

        for ($i = 0; $i < 80; $i++) {
            $female = $i % 2 === 0;
            $first = $this->pick($female ? self::FEMALE_NAMES : self::MALE_NAMES);

            /* Some patients carry two names or two surnames (docs/datos-pacientes.md). */
            if ($this->chance(0.3)) {
                $first .= ' '.$this->pick($female ? self::FEMALE_NAMES : self::MALE_NAMES, [$first]);
            }

            $last = $this->pick(self::SURNAMES);

            if ($this->chance(0.2)) {
                $last .= ' '.$this->pick(self::SURNAMES, [$last]);
            }

            $name = $first.' '.$last;
            $age = $this->ageForPatient($i);
            $birth = $this->today->copy()->subYears($age)->subDays(mt_rand(0, 364));
            $insurance = $this->insuranceForAge($age);

            /* Patients with an account get a fixed login (paciente1@…); the rest a name-based address. */
            $email = $i < 6 ? 'paciente'.($i + 1).'@'.self::EMAIL_DOMAIN : $this->emailFor($name, 'correo.test');
            $suffix = 1;
            while (isset($usedEmails[$email])) {
                $suffix++;
                $email = str_replace('@', $suffix.'@', $this->emailFor($name, 'correo.test'));
            }
            $usedEmails[$email] = true;

            $phone = $this->phone();
            $userId = null;

            /* A few patients have an account to log in to the portal; the rest are fichas cargadas por staff. */
            if ($i < 6) {
                $user = User::query()->firstOrCreate(
                    ['email' => $email],
                    ['name' => $name, 'phone' => $phone, 'password' => $password],
                );
                $user->assignRole('patient');
                $userId = $user->id;
            }

            $patient = Patient::query()->create([
                'user_id' => $userId,
                'name' => $name,
                'email' => $email,
                'phone' => $phone,
                'dni' => $this->dniForBirthYear((int) $birth->year, $i),
                'birth_date' => $birth->toDateString(),
                'address' => $this->pick(self::STREETS).' '.mt_rand(100, 3999),
                'affiliate_number' => $insurance === null ? null : $this->affiliateNumber($insurance),
            ]);

            if ($insurance !== null) {
                $patient->healthInsurances()->sync([$insurance]);
            }

            $this->patients[] = ['id' => $patient->id, 'insurance' => $insurance, 'age' => $age];
        }
    }

    private function seedExceptions(): void
    {
        /* Past sick leave: those days were never booked. */
        $this->exception('becerra', $this->today->copy()->subDays(12), $this->today->copy()->subDays(10), 'off', null, null, 'Enfermedad', false);

        /* Upcoming vacation and congress loaded after the patients booked: their reservations are «a reprogramar». */
        $vacation = $this->nextWeekday([1], $this->today->copy()->addDays(7));
        $this->exception('rojo', $vacation, $vacation->copy()->addDays(4), 'off', null, null, 'Vacaciones', true);
        $congress = $this->nextWeekday([1, 3], $this->today->copy()->addDays(2));
        $this->exception('rios', $congress, $congress, 'off', null, null, 'Congreso', true);

        /* Partial «no atiende», loaded before anyone booked those hours. */
        $errand = $this->nextWeekday([2, 4], $this->today->copy()->addDays(3));
        $this->exception('serrano', $errand, $errand, 'off', '09:00', '11:00', 'Trámite personal', false);

        /* «Otro horario»: a Wednesday afternoon instead of his usual days. */
        $extra = $this->nextWeekday([3], $this->today->copy()->addDays(4));
        $this->exception('morinigo', $extra, $extra, 'custom', '14:00', '18:00', null, false);
    }

    private function seedAppointments(): void
    {
        $now = now();
        $rows = [];
        $links = [];

        foreach ($this->professionals as $key => $professional) {
            $slot = (int) $professional->slot_duration_minutes;
            $specialties = array_map(fn (string $specialty) => $this->specialtyIds[$specialty], self::PROFESSIONALS[$key][3]);

            for ($offset = -self::DAYS_BACK; $offset <= self::DAYS_AHEAD; $offset++) {
                $day = $this->today->copy()->addDays($offset);
                $ratio = match (true) {
                    $offset < 0 => 0.7,
                    $offset === 0 => 0.75,
                    default => max(0.15, 0.75 - 0.02 * $offset),
                };

                foreach ($this->rangesOn($key, $day) as [$from, $to]) {
                    $cursor = $this->at($day, $from);
                    $end = $this->at($day, $to);

                    while ($cursor->copy()->addMinutes($slot)->lte($end)) {
                        $startsAt = $cursor->copy();
                        $cursor->addMinutes($slot);

                        if (! $this->chance($ratio)) {
                            continue;
                        }

                        $patient = $this->freePatient($startsAt);

                        if ($patient === null) {
                            continue;
                        }

                        $endsAt = $startsAt->copy()->addMinutes($slot);
                        $rows[] = $this->appointmentRow($professional, $key, $patient, $specialties, $startsAt, $endsAt, $now);
                        $links[$professional->id.'|'.$patient['id']] = ['professional_id' => $professional->id, 'patient_id' => $patient['id'], 'created_at' => $now, 'updated_at' => $now];
                        $this->booked[$key][] = [$startsAt, $endsAt];
                    }
                }
            }
        }

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('appointments')->insert($chunk);
        }

        foreach (array_chunk(array_values($links), 500) as $chunk) {
            DB::table('professional_patient')->insertOrIgnore($chunk);
        }
    }

    /** Reservations taken when the schedule was different: «Fuera del horario» in «Turnos a reprogramar». */
    private function seedOutsideScheduleAppointments(): void
    {
        $now = now();
        $professional = $this->professionals['heredia'];
        $specialties = [$this->specialtyIds['Clínica Médica']];
        $tuesday = $this->nextWeekday([2], $this->today->copy()->addDays(2));

        foreach (['10:00', '10:20'] as $time) {
            $startsAt = $this->at($tuesday, $time);
            $patient = $this->freePatient($startsAt);

            if ($patient === null) {
                continue;
            }

            $endsAt = $startsAt->copy()->addMinutes(20);
            DB::table('appointments')->insert($this->appointmentRow($professional, 'heredia', $patient, $specialties, $startsAt, $endsAt, $now));
            DB::table('professional_patient')->insertOrIgnore(['professional_id' => $professional->id, 'patient_id' => $patient['id'], 'created_at' => $now, 'updated_at' => $now]);
            $this->booked['heredia'][] = [$startsAt, $endsAt];
        }
    }

    private function seedSurgeries(User $staff): void
    {
        $surgeons = array_keys(array_filter(self::PROFESSIONALS, fn (array $professional) => $professional[7]));
        /** @var list<array{0: Carbon, 1: Carbon}> $operatingRoom */
        $operatingRoom = [];
        $plan = [
            ...array_fill(0, 10, 'past'),
            ...array_fill(0, 8, 'future'),
            ...array_fill(0, 4, 'to_schedule'),
            ...array_fill(0, 3, 'requested'),
            ...array_fill(0, 4, 'pending'),
        ];

        foreach ($plan as $n => $kind) {
            $key = $surgeons[$n % count($surgeons)];
            $professional = $this->professionals[$key];
            $patient = $this->patients[($n * 7 + 3) % count($this->patients)];
            /* Particular only where the flow allows it (straight to «A programar», d47). */
            $insurance = $kind === 'to_schedule' && $n % 2 === 0 ? null : ($patient['insurance'] ?? $this->insuranceIds[$n % count($this->insuranceIds)]);
            $row = [
                'patient_id' => $patient['id'],
                'professional_id' => $professional->id,
                'health_insurance_id' => $insurance,
                'requested_by_user_id' => $n % 3 === 0 && $professional->user_id !== null ? $professional->user_id : $staff->id,
                'status' => match ($kind) {
                    'past', 'future' => SurgeryStatus::Scheduled,
                    'to_schedule' => SurgeryStatus::ToSchedule,
                    'requested' => SurgeryStatus::Requested,
                    default => SurgeryStatus::Pending,
                },
                'note' => self::SURGERY_NOTES[$n % count(self::SURGERY_NOTES)],
            ];

            if ($kind === 'past' || $kind === 'future') {
                $interval = $this->operatingRoomSlot($key, $kind === 'past' ? -30 : 1, $kind === 'past' ? -1 : 30, 60 + 30 * ($n % 4), $operatingRoom);

                if ($interval === null) {
                    continue;
                }

                [$startsAt, $endsAt] = $interval;
                $operatingRoom[] = $interval;
                $row['starts_at'] = $startsAt;
                $row['ends_at'] = $endsAt;

                if ($kind === 'past') {
                    /* Two unmarked (they show «Pasada»), one absent, the rest attended (d52). */
                    $row['attendance'] = match ($n) {
                        0, 1 => null,
                        2 => AppointmentAttendance::Absent,
                        default => AppointmentAttendance::Attended,
                    };
                }
            }

            $surgery = new Surgery($row);
            $surgery->created_at = $this->today->copy()->subDays(40 - $n);
            $surgery->save();
        }
    }

    /**
     * First interval of `$minutes` on a weekday between the offsets that leaves the operating room free (d47)
     * and does not overlap the surgeon's reservations nor weekly schedule (d61). Tries days in a shuffled order.
     *
     * @param  list<array{0: Carbon, 1: Carbon}>  $operatingRoom
     * @return array{0: Carbon, 1: Carbon}|null
     */
    private function operatingRoomSlot(string $key, int $fromOffset, int $toOffset, int $minutes, array $operatingRoom): ?array
    {
        $offsets = range($fromOffset, $toOffset);
        shuffle($offsets);

        foreach ($offsets as $offset) {
            $day = $this->today->copy()->addDays($offset);

            if ($day->isWeekend()) {
                continue;
            }

            for ($minute = 7 * 60 + 30; $minute + $minutes <= 20 * 60; $minute += 30) {
                $start = $day->copy()->addMinutes($minute);
                $end = $start->copy()->addMinutes($minutes);
                $clash = fn (array $interval) => $interval[0]->lt($end) && $start->lt($interval[1]);

                if ($offset === 0 && $start->lte(now())) {
                    continue;
                }

                $inSchedule = false;
                foreach ($this->rangesOn($key, $day) as [$from, $to]) {
                    if ($clash([$this->at($day, $from), $this->at($day, $to)])) {
                        $inSchedule = true;
                    }
                }

                if (! $inSchedule
                    && ! collect($operatingRoom)->contains($clash)
                    && ! collect($this->booked[$key])->contains($clash)) {
                    return [$start, $end];
                }
            }
        }

        return null;
    }

    /**
     * Ranges the professional attended (or, for future days, had when patients booked) that day.
     * Respects «otro horario» and the exceptions that do not strand reservations.
     *
     * @return list<array{0: string, 1: string}>
     */
    private function rangesOn(string $key, Carbon $day): array
    {
        $date = $day->toDateString();
        $ranges = [];

        foreach ($this->rules[$key] as [$weekdays, $ruleRanges]) {
            if (in_array($day->dayOfWeekIso, $weekdays, true)) {
                $ranges = [...$ranges, ...$ruleRanges];
            }
        }

        foreach ($this->exceptions[$key] as $exception) {
            if ($date < $exception['from'] || $date > $exception['to']) {
                continue;
            }

            if ($exception['mode'] === AvailabilityException::MODE_CUSTOM) {
                $ranges = [[$exception['opens'], $exception['closes']]];

                continue;
            }

            if ($exception['strands']) {
                continue;
            }

            if ($exception['all_day']) {
                return [];
            }

            $ranges = $this->cut($ranges, (string) $exception['opens'], (string) $exception['closes']);
        }

        return $ranges;
    }

    /**
     * @param  list<array{0: string, 1: string}>  $ranges
     * @return list<array{0: string, 1: string}>
     */
    private function cut(array $ranges, string $from, string $to): array
    {
        $out = [];

        foreach ($ranges as [$start, $end]) {
            if ($end <= $from || $start >= $to) {
                $out[] = [$start, $end];

                continue;
            }
            if ($start < $from) {
                $out[] = [$start, $from];
            }
            if ($end > $to) {
                $out[] = [$to, $end];
            }
        }

        return $out;
    }

    private function exception(string $key, Carbon $from, Carbon $to, string $mode, ?string $opens, ?string $closes, ?string $reason, bool $strands): void
    {
        $allDay = $mode === AvailabilityException::MODE_OFF && $opens === null;

        AvailabilityException::query()->create([
            'professional_id' => $this->professionals[$key]->id,
            'starts_on' => $from->toDateString(),
            'ends_on' => $to->toDateString(),
            'mode' => $mode,
            'all_day' => $allDay,
            'opens_at' => $opens,
            'closes_at' => $closes,
            'reason' => $reason,
        ]);

        $this->exceptions[$key][] = [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'mode' => $mode,
            'all_day' => $allDay,
            'opens' => $opens,
            'closes' => $closes,
            'reason' => $reason,
            'strands' => $strands,
        ];
    }

    /**
     * @param  array{id: int, insurance: int|null, age: int}  $patient
     * @param  list<int>  $specialties
     * @return array<string, mixed>
     */
    private function appointmentRow(Professional $professional, string $key, array $patient, array $specialties, Carbon $startsAt, Carbon $endsAt, Carbon $now): array
    {
        $attendance = null;

        if ($startsAt->lte($now)) {
            $roll = mt_rand(1, 100);
            $attendance = match (true) {
                $roll <= 82 => AppointmentAttendance::Attended->value,
                $roll <= 90 => AppointmentAttendance::Absent->value,
                default => null,
            };
        }

        $insurance = $patient['insurance'] !== null && in_array($patient['insurance'], $this->accepts[$key], true)
            ? $patient['insurance']
            : null;

        return [
            'professional_id' => $professional->id,
            'patient_id' => $patient['id'],
            'specialty_id' => $specialties[count($specialties) > 1 && $this->chance(0.25) ? 1 : 0],
            'health_insurance_id' => $insurance,
            'starts_at' => $startsAt->format('Y-m-d H:i:s'),
            'ends_at' => $endsAt->format('Y-m-d H:i:s'),
            'attendance' => $attendance,
            'created_at' => $startsAt->copy()->subDays(mt_rand(1, 20))->min($now)->format('Y-m-d H:i:s'),
            'updated_at' => $now->format('Y-m-d H:i:s'),
        ];
    }

    /**
     * A random patient without another reservation starting at the same time.
     *
     * @return array{id: int, insurance: int|null, age: int}|null
     */
    private function freePatient(Carbon $startsAt): ?array
    {
        for ($try = 0; $try < 6; $try++) {
            $patient = $this->patients[mt_rand(0, count($this->patients) - 1)];
            $busy = $patient['id'].'|'.$startsAt->format('Y-m-d H:i');

            if (! isset($this->patientBusy[$busy])) {
                $this->patientBusy[$busy] = true;

                return $patient;
            }
        }

        return null;
    }

    /** A spread of ages: children, adults and retirees (who mostly have PAMI). */
    private function ageForPatient(int $i): int
    {
        return match ($i % 8) {
            0 => mt_rand(2, 15),
            1, 2 => mt_rand(18, 35),
            3, 4 => mt_rand(36, 55),
            5 => mt_rand(56, 64),
            default => mt_rand(65, 90),
        };
    }

    /** null = Particular. */
    private function insuranceForAge(int $age): ?int
    {
        if ($this->chance(0.2)) {
            return null;
        }

        if ($age >= 65 && $this->chance(0.75)) {
            return $this->insuranceIds[0];
        }

        return $this->insuranceIds[mt_rand(1, count($this->insuranceIds) - 1)];
    }

    private function affiliateNumber(int $insurance): string
    {
        return $insurance === $this->insuranceIds[0]
            ? sprintf('15%010d00', mt_rand(0, 2_000_000_000))
            : (string) mt_rand(10_000_000, 99_999_999).'/'.mt_rand(0, 9);
    }

    /** Argentine DNIs grow with the birth year; the index keeps them unique. */
    private function dniForBirthYear(int $year, int $i): string
    {
        $base = match (true) {
            $year < 1950 => 4_000_000,
            $year < 1965 => 8_000_000,
            $year < 1980 => 14_000_000,
            $year < 1995 => 25_000_000,
            $year < 2008 => 38_000_000,
            default => 48_000_000,
        };

        return (string) ($base + mt_rand(0, 4_000) * 1_000 + $i);
    }

    private function emailFor(string $name, string $domain = self::EMAIL_DOMAIN): string
    {
        $words = explode(' ', $this->ascii($name));
        $local = $words[0].'.'.end($words);

        return strtolower($local).'@'.$domain;
    }

    private function ascii(string $value): string
    {
        return strtr($value, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ñ' => 'n', 'Á' => 'A', 'É' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ú' => 'U', 'Ñ' => 'N', 'ü' => 'u']);
    }

    private function phone(): string
    {
        return sprintf('11%08d', mt_rand(30_000_000, 69_999_999));
    }

    /**
     * @param  list<int>  $weekdays  ISO
     */
    private function nextWeekday(array $weekdays, Carbon $from): Carbon
    {
        $day = $from->copy()->startOfDay();

        while (! in_array($day->dayOfWeekIso, $weekdays, true)) {
            $day->addDay();
        }

        return $day;
    }

    private function at(Carbon $day, string $time): Carbon
    {
        [$hour, $minute] = array_map('intval', explode(':', $time));

        return $day->copy()->setTime($hour, $minute);
    }

    private function chance(float $probability): bool
    {
        return mt_rand(1, 10_000) <= $probability * 10_000;
    }

    /**
     * @param  list<string>  $values
     * @param  list<string>  $except
     */
    private function pick(array $values, array $except = []): string
    {
        $options = array_values(array_diff($values, $except));

        return $options[mt_rand(0, count($options) - 1)];
    }
}
