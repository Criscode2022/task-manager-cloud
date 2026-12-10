---
title: Testing · visión
---

# Testing · visión

Task Cloud tiene **tres capas** de prueba más un job de **GitHub Actions**. Todas se pueden correr en local y en CI sin Neon real (excepto el smoke HTTP opcional `pnpm test:api`).

| Capa | Runner | Qué cubre | Comando |
|------|--------|-----------|---------|
| Unitario web | Jasmine + Karma (ChromeHeadless) | Componentes y servicios Angular (77 tests en 17 specs) | `pnpm test:ci` |
| Unitario API | Vitest | PIN, JWT, guards, ownership (21 tests en 6 ficheros) | `pnpm test:api` |
| Integración API | Vitest + Supertest + `@nestjs/testing` | HTTP real contra Nest, Neon mockeado (9 tests) | `pnpm test:integration` |
| E2E | Playwright (Chromium) | PWA: título, crear tarea, filtro de estado, pestaña Ajustes (4 tests) | `pnpm test:e2e` |
| E2E en navegador | Maestro (Chromium headless en CI) | Crear, completar, filtrar, editar, borrar y buscar tareas; Ajustes (6 flujos) | `maestro test .maestro/` |
| Smoke Neon (opcional) | `apps/api/scripts/test-api.mjs` | API viva + `DATABASE_URL` | `pnpm --filter @task-cloud/api test:api` |

Además, `pnpm test:scripts` corre 28 tests de `node:test` sobre los scripts de `scripts/`. Comprobado el 20 de octubre de 2026: unitarios, integración y scripts pasan en local, y el e2e pasa en CI.

CI (`.github/workflows/ci.yml`):

1. Job **quality** — lint, unit web, unit API, integración API, `build:api`.
2. Job **e2e** — instala Chromium y lanza Playwright (el `webServer` arranca Angular con `CI=true`).
3. Job **maestro** — instala Java y Maestro, arranca `pnpm start` en :4200 y corre los 6 flujos de Maestro en Chromium headless.

No hace falta un Postgres en Actions: la integración sustituye `DatabaseService` por un fake. El e2e no depende de que `/api` responda para pintar el header.

Siguientes documentos: [unitarios](./13-testing-unit.md) · [integración](./14-testing-integration.md) · [e2e](./15-testing-e2e.md) · [CI](./16-testing-ci.md).
