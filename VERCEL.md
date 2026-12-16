# Deploy Task Cloud on Vercel (single project)

The whole Turborepo deploys as **one Vercel project**:

- `apps/web` builds to static files (`apps/web/www`) served by Vercel's CDN
- `apps/api` (NestJS) compiles to `apps/api/dist` and runs as **one serverless
  function** via the root `api/index.js` entry
- `/api/*` is rewritten to the function; everything else falls back to the SPA
- Frontend and API share the same origin, so no CORS configuration is needed in
  production and the web `API_BASE_URL` can stay at its default `/api`

Everything is wired in the root `vercel.json`.

The same file sends `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`,
`X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin` on every path
(the `headers` block), so no other site can frame the app.

## 1. Import the repo

1. Open [vercel.com/new](https://vercel.com/new) and import this Git repository.
2. Leave **Root Directory** at the repository root (do not select a subfolder).
3. Framework preset: **Other** (the root `vercel.json` provides build/output
   settings — build command `turbo run build` for both apps, output
   `apps/web/www`).

## 2. Set environment variables

Project → Settings → Environment Variables (Production + Preview):

| Name | Required | Notes |
|------|----------|-------|
| `DATABASE_URL` | yes | Neon connection string |
| `JWT_SECRET` | yes | `openssl rand -hex 32` |
| `PIN_PEPPER` | yes | `openssl rand -hex 32` |
| `SESSION_TTL_SECONDS` | no | default `86400` |
| `API_BASE_URL` | no | defaults to `/api` (same origin); leave unset |
| `ALLOWED_ORIGINS` | no | only needed if another origin must call the API |
| `ALLOW_VERCEL_PREVIEWS` | no | default `true`: accepts `https://*.vercel.app` origins |

The API also validates `AUTH_RATE_LIMIT` and `AUTH_RATE_WINDOW_MS`, but does not read them yet: registration and login are limited to 10 requests per IP every 15 minutes in code.

## 3. Deploy

Push to the connected branch (or click **Deploy**). Vercel runs:

```
pnpm install --frozen-lockfile
pnpm exec turbo run build --filter=@task-cloud/web --filter=@task-cloud/api
```

and publishes the static PWA plus the `/api/*` function.

## 4. Smoke checks

- `GET https://<project>.vercel.app/api/health` → `{ "ok": true, "service": "task-cloud-nest-api" }`
- `GET https://<project>.vercel.app/manifest.webmanifest` returns the manifest JSON, not `index.html`. If it returns HTML, the build didn't copy `apps/web/public/`, and browsers won't offer to install the app.
- Open `https://<project>.vercel.app` → Settings → Upload tasks and get a PIN → sync tasks
- In Chrome, the install button in the header opens the browser's install dialog

## How the API function works

`api/index.js` boots the compiled Nest app (`apps/api/dist`) with an Express
adapter, caches it across warm invocations, and serves every `/api/*` request.
`apps/api/src/app.setup.ts` (`configureApp`) holds the shared pipes / filters /
prefix so the serverless entry and the standalone server (`main.ts`) behave
identically.

Notes:

- Rate limiting is in-memory per function instance (best effort).
- The function has `maxDuration: 30` and includes `apps/api/dist/**` via
  `vercel.json` → `functions`.
- Turborepo Remote Caching is enabled automatically for Vercel-linked repos.

## Local development (unchanged)

```bash
pnpm api          # Nest on :3001
pnpm start        # Angular on :4200, proxies /api
```
