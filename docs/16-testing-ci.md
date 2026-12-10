---
title: Testing · GitHub Actions
---

# Testing · GitHub Actions

Workflow: `.github/workflows/ci.yml`. Se dispara en `push` y `pull_request` a `main`.

## Job `quality`

```yaml
- name: Lint web
  run: pnpm lint:ci
- name: Run web unit tests
  run: pnpm test:ci
- name: Run API unit tests
  run: pnpm test:api
- name: Run API integration tests
  run: pnpm test:integration
- name: Build Nest API
  run: pnpm build:api
```

`pnpm/action-setup@v4` lee `packageManager: pnpm@11.21.0`. Node 22 + cache de pnpm. `pnpm install --frozen-lockfile` falla si el lock no está commiteado.

## Job `e2e`

```yaml
- name: Install Playwright Chromium
  run: pnpm exec playwright install --with-deps chromium
- name: Run end-to-end tests
  run: pnpm test:e2e
  env:
    CI: true
    API_BASE_URL: /api
```

Chromium se instala en el runner; no se sube al repo. `retries: 2` solo en CI (`playwright.config.ts`).

## Job `maestro`

```yaml
- name: Install Maestro
  run: |
    curl -fsSL https://get.maestro.mobile.dev | bash
    echo "$HOME/.maestro/bin" >> "$GITHUB_PATH"
- name: Start the web app
  run: pnpm start > dev-server.log 2>&1 &   # y espera a que :4200 responda
- name: Run the Maestro flows
  run: maestro test --headless --screen-size 1280x1400 .maestro/
```

Corre los 6 flujos de `.maestro/` ([e2e](./15-testing-e2e.md)) contra la web en :4200, sin API: la lista vive en el dispositivo. `MAESTRO_VERSION: 2.12.1` fija la versión del CLI, y `actions/setup-java` pone Java 21, sin el que Maestro no arranca. El runner no tiene pantalla, así que Chromium va headless, en una ventana de tamaño fijo. Si un flujo falla, el job sube las capturas y los logs de `~/.maestro/tests` como artefacto `maestro-debug`.

## Por qué no hay errores de entorno

| Riesgo | Mitigación |
|--------|------------|
| `validateEnv` exige secretos | `test/setup-env.ts` asigna JWT/PIN de 32+ caracteres **antes** de importar `AppModule` |
| Decoradores Nest sin metadata | `unplugin-swc` con `decoratorMetadata: true` en `vitest.integration.config.ts` |
| Build nativo de SWC | `pnpm-workspace.yaml` → `allowBuilds["@swc/core"] = true` |
| Neon no está en Actions | `DatabaseService` mockeado |
| `set-env.js` pide `.env` | `CI=true` genera environments y sale 0 |
| Angular tarda en servir | `webServer.timeout: 180000` y `toBeVisible({ timeout: 20000 })` |
| Lockfile desfasado | `--frozen-lockfile` + commit de `pnpm-lock.yaml` |

Si un job rojo es flaky de Playwright, el primer sitio a mirar es el locator de Ionic (preferir `ion-tab-button[tab=…]` a `getByRole('tab')`).
