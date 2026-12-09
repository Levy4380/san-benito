# Flujo de trabajo: ramas, PRs, calidad y ambigüedad

## Git

- Ramas `feature/<slug>` desde `staging`; PR contra `staging`. `staging` → `main` por PR del dueño.
- Conventional Commits; todo por PR.
- Los PRs a `staging` no corren el CI de tests (solo PRs a `main` o `develop`).

## Antes de abrir o reportar un PR (evita conflictos)

Los PRs paralelos chocan casi siempre en `agents/business/decisions.md` y en el `.md` del tema (todos agregan su `dNN` en el mismo lugar). Por eso:

1. `git fetch origin staging` y `git merge origin/staging` en tu rama **justo antes** de abrir el PR y de dar el reporte final.
2. Si hay conflicto en esos `.md`, conservá las dos entradas, la de menor `dNN` primero, y sin marcadores `<<<<`.
3. Volvé a elegir el `dNN` si otro PR tomó el tuyo; confirmá con `gh api repos/Levy4380/san-benito/pulls/<n> --jq .mergeable_state` que no quede `dirty`.
4. Si más tarde otro PR entra a `staging` y tu PR queda `dirty`, mergeá `staging` de nuevo: no esperes a que el dueño lo note.

## Quality gates

```bash
./vendor/bin/sail artisan test
composer pint
./vendor/bin/sail yarn build
./vendor/bin/sail yarn lint
```

En el entorno de agentes solo corren los de frontend; ver [environment.md](environment.md).

## Protocolo ante ambigüedad

Si durante la implementación aparece una decisión no cubierta, **no improvisar**: preguntar al dueño y registrarla en el archivo de negocio del tema, con el siguiente número `dNN` libre, y sumarla a [../business/decisions.md](../business/decisions.md).

Abiertos: campos de [data-model.md](../business/data-model.md) «Campos demo sin schema». Ante duda de IA: **gana `agents/business/`**. Visual: [../frontend/](../frontend/).

Antes, `new-design.md` era la única fuente de verdad de producto y `design.md` la visual; su contenido vive ahora en `agents/business/` y `agents/frontend/`, sin cambios de reglas.
