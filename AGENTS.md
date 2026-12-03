# AGENTS.md — san-benito

El contexto para agentes vive en **[agents/](agents/README.md)**. No leas todo: abrí [agents/README.md](agents/README.md) y cargá solo los archivos que la tarea necesita.

## Siempre

1. [agents/system/environment.md](agents/system/environment.md): sin Sail ni Composer en agentes; PHP solo `php -l`; yarn Classic, prohibido `"packageManager"`.
2. [agents/system/workflow.md](agents/system/workflow.md): ramas `feature/<slug>` desde `staging`, PR contra `staging`, Conventional Commits. Ante ambigüedad, preguntar, no inventar.

## Según la tarea

- UI (componentes, estilos, layout): `agents/frontend/` — sin reglas de negocio.
- Reglas de negocio: `agents/business/<tema>.md` — índice de decisiones `dNN` en `agents/business/decisions.md`.
