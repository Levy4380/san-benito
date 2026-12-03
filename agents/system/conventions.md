# Convenciones de código y arquitectura

**Arquitectura:** Services + Eloquent directo (sin repositories). Controllers finos. FormRequests. Policies. D2 y D9 no se reabren.

## Decisiones

- **D2 — Patrón de datos: Services + Eloquent directo.** No hay capa Repository.
  Reglas duras: (a) los controllers **nunca** hacen queries ni contienen lógica — solo
  reciben el request validado, llaman a un service y devuelven una respuesta Inertia;
  (b) toda query reutilizable se encapsula como **scope de Eloquent** en el modelo.
- **D9 — Idioma**: código, tablas, nombres de ruta, nombres de archivo y paths de acción en **inglés**; textos visibles de UI en **español**. Excepción: el path de un GET que renderiza Inertia va en **español**. El prefijo de staff queda **`admin`**, corto, nunca `administracion`. Las acciones (`POST` / `PATCH` / `PUT` / `DELETE` y los GET que responden JSON) viven en la raíz, en inglés, sin prefijo `/paciente`, `/profesional` ni `/admin`. Los **nombres** de ruta siguen el rol en inglés aunque el path esté en español: `patient.*` (`/paciente/...`), `professional.*` (`/profesional/...`), `admin.*` **solo** para paths bajo `/admin`; las acciones en la raíz no llevan prefijo de rol (`professionals.windows.program`, `appointments.store`). Toda ruta tiene nombre único (las redirecciones legadas también, para que `route:cache` funcione). La autorización nunca depende del nombre ni del path de la ruta: se decide por capability (D10); en las requests staff-o-propio, una ruta con `{professional}` acepta el permiso staff o el propio si ese professional es el actor, y una sin `{professional}` actúa sobre la agenda del actor (`AuthorizesStaffOrOwn`).

## Stack

No cambiar el stack.

| Capa | Tecnología |
|---|---|
| Backend | Laravel 12 (PHP 8.2+) |
| Base del proyecto | Starter kit oficial **React** de Laravel 12 (Inertia + React + TypeScript + Tailwind; auth con Fortify). Versiones las del starter kit. |
| Roles/permisos | `spatie/laravel-permission` |
| Base de datos | MySQL 8.0 (tests contra base `testing`) |
| Package manager JS | yarn **Classic 1.x** (`yarn.lock` v1) — prohibido `npm`, el campo `"packageManager"` en `package.json`, Corepack (`enable` / `use` / `prepare yarn@4` / `yarn@stable`) y Yarn Berry/4 |
| Calidad | PHPUnit, Laravel Pint, ESLint + Prettier |
| Entorno local | Laravel Sail (Docker). Nada corre fuera del contenedor. |

Contenedores Sail: `laravel.test`, `mysql`, `queue`, `mailpit` (sin uso de mails en v1, D8).

Comandos siempre vía Sail (`./vendor/bin/sail …`); `composer pint` en el host según [environment.md](environment.md).
