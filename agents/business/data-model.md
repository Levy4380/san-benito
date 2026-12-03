# Modelo de datos

Tablas, columnas, modelos y relaciones. Las reglas de cada tema viven en su archivo (ver [decisions.md](decisions.md)).

```mermaid
erDiagram
    users |o--o| professionals : "user_id"
    users |o--o| patients : "user_id"
    professionals ||--o{ professional_specialty : "professional_id"
    specialties ||--o{ professional_specialty : "specialty_id"
    professionals ||--o{ availability_windows : "professional_id"
    professionals ||--o{ availability_rules : "professional_id"
    professionals ||--o{ availability_exceptions : "professional_id"
    professionals ||--o{ appointments : "professional_id"
    patients ||--o{ appointments : "patient_id"
    specialties ||--o{ appointments : "specialty_id"
    professionals ||--o{ professional_patient : "professional_id"
    patients ||--o{ professional_patient : "patient_id"
```

### `specialties`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `name` | string | unique |
| timestamps | | |

Seeder v1: Clínica Médica, Pediatría, Cardiología, Dermatología, Traumatología, Ginecología. La demo agrega Oftalmología y Neurología: **gap de catálogo**, no ampliar el seeder en este documento.

### `professionals`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `user_id` | FK `users.id` | **nullable**, **unique**, null on delete (d55) |
| `name` | string | not null |
| `email` | string | nullable, **unique** (requerido si hay cuenta) |
| `phone` | string | nullable |
| `dni` | string | nullable en la tabla (filas previas), **unique**; requerido en el alta |
| `gender` | string | `female` \| `male`, default `male` |
| `degree` | string | `doctor` \| `licentiate`, default `doctor` |
| `license_number` | string | unique |
| `slot_duration_minutes` | unsigned smallint | not null, default **20** (d20) |
| timestamps | | |

### `patients`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `user_id` | FK `users.id` | **nullable**, **unique**, null on delete |
| `name` | string | not null |
| `email` | string | not null, **unique** |
| `phone` | string | nullable |
| `dni` | string | unique |
| `birth_date` | date | not null |
| `address` | string | nullable en la tabla; requerido en el alta (d56) |
| `affiliate_number` | string(64) | nullable; requerido si hay obra social (d56) |
| timestamps | | |

`user_id` null es una ficha sin cuenta: no hay fila en `users`. Borrar el user deja la ficha y sus turnos (`nullOnDelete`; no `cascadeOnDelete`). `professionals.user_id` sigue el mismo patrón desde d55 (nullable, `nullOnDelete`; identidad en `professionals`). La identidad de la ficha (`name`, `email`, `phone`) vive en `patients`. Cuando hay cuenta, esos tres campos se escriben también en `users` y quedan iguales. `email` es la llave del attach en el registro (d13), en minúsculas. La obra del paciente no es una columna: pivote `patient_health_insurance` 0..1 (d40). `health_insurance` en el JSON es el `name` de esa obra, o `null`. `user` en el JSON es la cuenta, o `null` si no hay; no se inventa un user sintético.

### `availability_windows`

Bloque de trabajo suelto del professional (desde d63, en la práctica solo sobreturnos). **No** es un turno. Se suma a las franjas que salen de `availability_rules` (d63).

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `starts_at` | datetime | not null |
| `ends_at` | datetime | not null |
| timestamps | | |

Índice `(professional_id, starts_at)`. Solape entre franjas del mismo professional: lo valida el service (d11), no hace falta unique de pared a pared.

### `availability_rules` (d63)

Horario semanal del professional.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `weekdays` | json | lista de días ISO 1–7, al menos uno |
| `ranges` | json | lista de `{start, end}` HH:MM, sin solapes |
| timestamps | | |

Modelo `AvailabilityRule` (casts array).

### `availability_exceptions` (d63)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `starts_on` | date | not null |
| `ends_on` | date | not null, ≥ `starts_on` |
| `mode` | string(10) | `off` \| `custom` |
| `all_day` | boolean | solo `off` |
| `opens_at` | time | nullable; requerido en `custom` y en `off` parcial |
| `closes_at` | time | nullable; > `opens_at` |
| `reason` | string(40) | nullable; motivo de `off` (default «Otro») |
| timestamps | | |

Índice `(professional_id, starts_on, ends_on)`. Modelo `AvailabilityException` (`MODE_OFF`, `MODE_CUSTOM`, `REASONS`, scope `touching`).

Programar N×M: una fila por cada (día × rango). Ejemplo: días 14 y 15, franja 09:00–12:00 → dos filas.

### `appointments`

**Solo reservas** (paciente concreto, horario concreto, especialidad concreta). No hay filas `available`.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `patient_id` | FK `patients.id` | **not null**, restrict on delete |
| `specialty_id` | FK `specialties.id` | **not null**, restrict on delete (d38) |
| `health_insurance_id` | FK `health_insurances.id` | nullable, null on delete; null = Particular (d40) |
| `starts_at` | datetime | not null |
| `ends_at` | datetime | not null |
| `attendance` | string(16) | nullable; `attended` \| `absent` (D7) |
| timestamps | | |

Constraints: `unique(professional_id, starts_at)`; índice `patient_id`; índice `(professional_id, starts_at)`.

No hay columna `status`: el estado se calcula (D7) a partir de `starts_at` y `attendance`. Invariante: cada fila es una reserva vigente.

### `professional_specialty`

Pivote N:N professional ↔ especialidad (D4). Sin modelo Eloquent propio.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `specialty_id` | FK `specialties.id` | not null, cascade on delete (d34) |
| timestamps | | |

Constraint: `unique(professional_id, specialty_id)`. El alta de professional exige **mínimo una** fila. El catálogo puede dejarlo en cero (d34). Las reservas copian **una** especialidad de este catálogo en `appointments.specialty_id` (d38); los huecos **no**.

### `health_insurances`

Catálogo de obras sociales (d40). Particular **no** es una fila.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `name` | string | unique, not null |
| timestamps | | |

### `patient_health_insurance`

Pivote paciente ↔ obra, **0..1** (d40). Sin modelo Eloquent propio.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `patient_id` | FK `patients.id` | not null, cascade on delete, **unique** |
| `health_insurance_id` | FK `health_insurances.id` | not null, cascade on delete |
| timestamps | | |

Constraint: `unique(patient_id)` y `unique(patient_id, health_insurance_id)`. Cero filas = Particular.

### `professional_health_insurance`

Pivote N:N professional ↔ obra (d40). Cero filas es válido. Sin modelo Eloquent propio.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `health_insurance_id` | FK `health_insurances.id` | not null, cascade on delete |
| timestamps | | |

Constraint: `unique(professional_id, health_insurance_id)`.

### `professional_patient`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `patient_id` | FK `patients.id` | not null, cascade on delete |
| timestamps | | |

Constraint: `unique(professional_id, patient_id)`.

### `users`

Starter kit + `phone` (string, nullable). Es solo la cuenta (login). `dni` y `birth_date` no van en users (D10). `name`, `email` y `phone` de la ficha viven en `patients`; cuando hay cuenta, se copian a `users` y quedan iguales. Editar el perfil de un user con patient sincroniza `patients.name` / `email` / `phone`.

### Modelos y relaciones

- `User`: `hasOne(Professional)`, `hasOne(Patient)`, `HasRoles`.
- `Professional`: `belongsTo(User)`, `belongsToMany(Specialty)` vía `professional_specialty`, `belongsToMany(HealthInsurance)` vía `professional_health_insurance`, `hasMany(AvailabilityWindow)`, `hasMany(Appointment)`, `belongsToMany(Patient)` vía `professional_patient`. Scopes `forSpecialty($specialtyId)` y `withSpecialties()` (whereHas sobre la pivote).
- `Patient`: `belongsTo(User)` nullable, `hasMany(Appointment)`, `belongsToMany(Professional)` vía `professional_patient`, `belongsToMany(HealthInsurance)` vía `patient_health_insurance` (0..1). Accessor `health_insurance`: `name` o `null`. La relación de obras no se serializa. `user` se serializa y es `null` si no hay cuenta.
- `Specialty`: `belongsToMany(Professional)` vía `professional_specialty`, `hasMany(Appointment)`.
- `HealthInsurance`: `belongsToMany(Professional)` vía `professional_health_insurance`, `belongsToMany(Patient)` vía `patient_health_insurance`.
- `AvailabilityWindow`: `belongsTo(Professional)`. Scopes: `forProfessional`, `overlapping($start, $end)`, `onDate($date)`.
- `Appointment`: `belongsTo(Professional)`, `belongsTo(Patient)`, `belongsTo(Specialty)`. Scopes: `forProfessional`, `forPatient`, `upcoming()` ( `starts_at` futuro ). **No** hay scope `available()` sobre esta tabla.

Huecos libres: **no** son un modelo Eloquent. Un service los deriva (franjas del professional + duración − reservas que solapan).

Sin modelo Eloquent propio para las pivotes (`professional_patient`, `professional_specialty`, `patient_health_insurance`, `professional_health_insurance`) en v1. Factories de dominio. `AppointmentFactory` solo estados de reserva (ya no `available()`).

### Campos demo sin schema

La demo **muestra** datos que **no** están en el schema. **No migrar** hasta decisión del dueño.

| Campo en la demo | Dónde se ve | Schema hoy | Mapeo propuesto | Decisión |
|---|---|---|---|---|
| Nombre / apellido por separado (professional) | `#page-professional-profile` | `users.name` (un string) | Parsear `name`, o columnas `first_name`/`last_name` | **Abierta** |
| Documento del professional | `#page-professional-profile` | no existe | ¿DNI en `professionals` o en `users`? | **Abierta** |
| Matrícula | `#page-professional-profile` | `professionals.license_number` | Usar `license_number` | Cerrado (ya existe) |
| Obras sociales del professional (lista) | `#page-professional-profile` | pivote `professional_health_insurance` | No se listan en el perfil. Las asocia `super_admin` (d40) | Cerrado (d40) |
| Nombre / apellido por separado (paciente) | `#page-patient-profile` | `users.name` | Igual que professional | **Abierta** |
| Número de socio | `#page-patient-profile`; card de vincular | no existe | `patients.member_number` nullable | **Abierta** |

Hasta que el dueño cierre: mostrar lo que sí tiene schema. No inventar persistencia para el resto.
