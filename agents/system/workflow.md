# Flujo de trabajo: ramas, PRs, calidad y ambigüedad

## Git

- Ramas `feature/<slug>` desde `staging`; PR contra `staging`. `staging` → `main` por PR del dueño.
- Conventional Commits; todo por PR.
- Los PRs a `staging` no corren el CI de tests (solo PRs a `main` o `develop`).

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
