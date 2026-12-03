# Entorno y herramientas

## Stack (resumen)

Laravel 12 + Inertia + React + TypeScript + Vite + Tailwind. Spatie Permission (roles `patient`, `professional`, `admin`, `super_admin`). Sail (Docker): `laravel.test`, `mysql`, `queue`, `mailpit`. Detalle y "no cambiar el stack": [conventions.md](conventions.md). Guía humana para levantar el proyecto: [../../developer.md](../../developer.md).

## Entorno de los agentes (sin Docker)

Los agentes **no tienen Docker ni Sail**, y su PHP local (8.3) no es compatible con el `composer.lock` (pide 8.4).

- **No** correr `composer install`, **no** levantar Sail, **no** correr tests de PHP.
- PHP: validar solo sintaxis con `php -l <archivo>`.
- Frontend: sí se puede usar yarn: `yarn lint`, `yarn prettier`/`format`, `tsc`, `yarn build`.
- Tests de PHP: escribirlos o actualizarlos, pero no correrlos. Al terminar, decir qué correr con `./vendor/bin/sail artisan test --filter=...`.

## Entorno del dueño (con Sail)

Todo corre en Sail: `./vendor/bin/sail …` para PHP / Composer / yarn / tests. `composer pint` en el host si hay PHP; si no, `./vendor/bin/sail bin pint`.

```bash
./vendor/bin/sail up -d
./vendor/bin/sail artisan migrate --seed
./vendor/bin/sail yarn dev
./vendor/bin/sail artisan test
composer pint
./vendor/bin/sail yarn build
./vendor/bin/sail yarn lint
```

## yarn Classic (regla dura)

- **yarn Classic 1.22.x** (lockfile `# yarn lockfile v1`), no npm.
- **Prohibido** el campo `"packageManager"` en `package.json` (Yarn 1.22 aborta si existe). Borrarlo si aparece; no poner `yarn@1.22.22` ni Yarn 4.
- El error Corepack (`defines "packageManager"` + `Yarn is 1.22.22`) se arregla **borrando** el campo, no con `corepack enable` / `prepare yarn@stable` / Yarn 4.
