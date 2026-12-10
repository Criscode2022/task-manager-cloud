---
title: Testing · e2e
---

# Testing · e2e

Playwright en la raíz del monorepo. Config: `playwright.config.ts`. Specs: `e2e/home.spec.ts`.

```bash
pnpm test:e2e
```

En CI, Playwright arranca Angular solo:

```ts
webServer: {
  command: 'pnpm --filter @task-cloud/web start',
  url: 'http://127.0.0.1:4200',
  env: { CI: 'true', API_BASE_URL: '/api' },
}
```

`CI=true` hace que `apps/web/scripts/set-env.js` genere `environment.local.ts` **sin** copiar `.env` (no hay secretos en Actions).

## Specs reales

```ts
async function openPwa(page: Page) {
  await page.goto('/');
  await expect(page.locator('ion-tab-bar')).toBeVisible({ timeout: 20_000 });
}

test('renders the product title in the header', async ({ page }) => {
  await openPwa(page);
  await expect(page.locator('h1.header-title')).toContainText(/Task Cloud/i);
});

test('shows the All filter control once there is a task', async ({ page }) => {
  await openPwa(page);
  const title = page.locator('form.task-form .composer-title');
  await title.fill('E2E filter');
  await title.press('Enter');
  await expect(page.getByRole('radio', { name: /All/ })).toBeVisible();
});

test('can open the Options tab', async ({ page }) => {
  await openPwa(page);
  await page.locator('ion-tab-button[tab="options"]').click();
  await expect(page).toHaveURL(/options/i);
  await expect(page.locator('app-tab-options h1')).toContainText(/settings|ajustes/i);
});

test('creates a local task from the capture field', async ({ page }) => {
  await openPwa(page);
  const form = page.locator('form.task-form');
  await expect(form).toBeVisible();
  await form.locator('.composer-title').fill('E2E milk');
  await form.evaluate((el) => (el as HTMLFormElement).requestSubmit());

  await expect(page.locator('.task-title').filter({ hasText: 'E2E milk' })).toBeVisible({
    timeout: 15_000,
  });
});
```

Ionic no expone `role="tab"` de forma fiable en `ion-tab-button`, por eso el locator usa el atributo `tab="options"` (la ruta sigue siendo `/tabs/options`, aunque la pestaña se llame Ajustes). El título se afirma con `h1.header-title` (el `h1` dentro de `ion-toolbar` no siempre entra en el árbol de `heading`). El filtro de estado es un control segmentado con `role="radiogroup"`, así que se busca por `getByRole('radio')`; solo aparece cuando hay al menos una tarea.

La creación e2e es **offline**: escribe en el campo de captura de la cabecera y afirma `.task-title`. No hace falta Neon.

Esta suite también pilla regresiones de arranque:

- `provideTranslateHttpLoader()` va en `providers` de `AppModule`, no en `TranslateModule.forRoot({ loader })`. Si no, `NG0201: No provider found for TranslateLoader`.
- En pnpm, `preserveSymlinks: true` en `angular.json` + `PathLocationStrategy` evitan `NG0203` al inyectar `LocationStrategy` (la PWA quedaba en `<ion-app></ion-app>` vacío).

La PWA pinta lista y ajustes **offline**. No se afirma sync/PIN en e2e de CI (eso es el smoke Neon).

## Maestro

Además de Playwright, `.maestro/` tiene 6 flujos de [Maestro](https://maestro.dev) que usan la lista en Chromium como una persona: con el texto que se ve en pantalla en lugar de selectores CSS. Trabajan solo con la lista del dispositivo, así que no necesitan la API ni Neon.

| Flujo | Comprueba |
|-------|-----------|
| `smoke.yaml` | La lista vacía y la pestaña Ajustes, con la lista guardada en el dispositivo |
| `create-task.yaml` | El campo de captura añade con Enter; desplegado, guarda nota, prioridad y etiquetas |
| `complete-and-filter.yaml` | Marcar una tarea la pasa a Hechas, y Abiertas / Hechas / Todas muestran cada grupo |
| `edit-and-delete.yaml` | La tarea se edita en su sitio; Borrar la quita con un Deshacer que la devuelve |
| `search-and-narrow.yaml` | La búsqueda encuentra por título y etiqueta, y los chips de prioridad y etiqueta filtran |
| `settings.yaml` | El idioma cambia la app, y Borrar todas las tareas pide confirmación |

Las mismas palabras salen en varios sitios (una etiqueta en las sugerencias del campo de captura, en los chips y en la fila; el título de una alerta y su botón), así que esos toques se acotan:

```yaml
- tapOn:
    text: "\\s*#papers\\s*"
    childOf:
      id: "Narrow by priority or tag"
```

```bash
pnpm start               # solo la web, en :4200
maestro test .maestro/   # los 6 flujos
maestro test --headless --screen-size 1280x1400 .maestro/   # igual que CI, sin ventana
```

Los agentes tienen además el servidor MCP de Maestro (`maestro` en `.mcp.json`), que arranca `scripts/maestro-mcp.mjs`: inspecciona la pantalla, corre un flujo y ayuda a escribir los nuevos. El script busca Java y el CLI, porque Maestro no arranca sin `JAVA_HOME`.

CI corre los 6 flujos en el job `maestro` de `ci.yml`, junto a Playwright ([CI](./16-testing-ci.md)). Comprobado el 10 de diciembre de 2026: los 6 pasan en local, con ventana y headless.
