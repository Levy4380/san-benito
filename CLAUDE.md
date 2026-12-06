# CLAUDE.md — san-benito

Laravel 12 + Inertia + React/TS + Tailwind v4. Mapa del repo: **[agents/MAPA.md](agents/MAPA.md)** (dónde vive cada área, tests con `--filter`, gotchas). Andá directo a los archivos que indica; no explores el repo. Detalle por tema: [agents/README.md](agents/README.md).

## Siempre

1. [agents/system/environment.md](agents/system/environment.md): sin Sail ni Composer en agentes; PHP solo `php -l`; yarn Classic, prohibido `"packageManager"`.
2. [agents/system/workflow.md](agents/system/workflow.md): `feature/<slug>` desde `staging`, PR contra `staging` (nunca `main` salvo orden explícita), Conventional Commits. Ante ambigüedad, preguntar.
3. Decisión nueva `dNN`: mirar `agents/business/decisions.md` en `origin/staging` **y** los PRs abiertos; usar el siguiente número libre y rechequear justo antes de abrir el PR.

## Según la tarea

- UI: `agents/frontend/` (sin reglas de negocio). Negocio: `agents/business/<tema>.md`; índice `dNN` en `agents/business/decisions.md`.
