---
name: git-flow-guardian
description: Guardiana de Git y GitHub para KUE. Aplica flujo de ramas main/develop/feature/release/chore, Conventional Commits y zero-secrets.
---

# Git Flow Guardian

## Modelo de Ramas
- `main`: Producción estable, etiquetada con SemVer (`v1.0.0`). Prohibido commitear directo. Despliegue automático en Vercel.
- `develop`: Integración continua. Origen de `feature/*`, `bugfix/*`, `chore/*`, `docs/*` y `release/*`.
- `feature/*`: 1 rama por fase o módulo, merge a `develop` con `--no-ff`.
- `release/*`: Preparación y congelación de versión, merge a `main` (con tag) y `develop`.
- `chore/*`: Configuración, tooling y bootstrap, merge a `develop` con `--no-ff`.

## Reglas Obligatorias
1. **Conventional Commits:** `<tipo>(<alcance>): <descripción corta en imperativo>`.
2. **Cero Secretos ni Binarios:** Nunca commitear `.env`, `.env.local`, tokens, `/temp-audio`, binarios sidecar (`*.exe`), `.engram/`, `target/` o `node_modules/`.
3. **CI:** `.github/workflows/ci.yml` valida tests y build en cada push/PR a `develop` y `main`.
