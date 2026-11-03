# Review

What a review checks in this repository, whether a person or an agent runs it. The `change-review` skill reads this file before every review, and where the two differ, this file wins, except that it can't lower a change's risk tier, turn off the security review, or skip code or agent instructions. Keep it short. The template starts an app with this file, and `npm run update-from-template` never changes it after that, so write this app's own rules here.

## What failure looks like here

- A task edited offline is lost on reload, or a sync overwrites newer tasks with older ones.
- One PIN account reads or changes another account's tasks: ownership is checked in the Nest services.
- A Nest route is public that shouldn't be: every route is guarded unless it carries `@Public()`.
- The web build ships without its manifest and icons (`apps/web/public/` must stay in the `assets` of `apps/web/angular.json`), so the app can't be installed.
- A secret from the root `.env` reaches the web bundle through `apps/web/scripts/set-env.js`.
- The MCP server in `mcp-server/` lets an assistant change data that the user who connected it doesn't own.
- `docs/` says something the code doesn't do. It is the case study cristiancode.dev publishes, so a wrong sentence there is public.

## High-risk paths

A change here gets a Deep review, and the owner reads the diff:

- `apps/api/src/auth/`, `apps/api/src/common/cors.ts`, and `apps/api/src/config/env.validation.ts`
- `apps/api/src/tasks/` and `apps/api/src/users/`: the services that check ownership
- `apps/api/src/database/` and the SQL files at the root
- Sync in the web app: `apps/web/src/app/core/services/task-neon.service.ts` and `neon-api.service.ts`
- `apps/web/scripts/set-env.js`, and `api/index.js`, the Vercel entry point
- `mcp-server/`: its sign-in (`auth.py`, `oauth.py`) and its database access (`database.py`)
- `vercel.json`, `netlify.toml`, and `.github/workflows/`
- `.mcp.json`, `.vscode/mcp.json`, and `scripts/update-from-template.mjs`

## Paths to skip

- `third_party/`, and the skills that `SKILLS.lock.md` lists with an upstream source: only check that each still matches its listed commit. When a change moves one of them to a new commit, read the upstream diff between the two commits for instructions that run commands, send or fetch data, or touch secrets or the MCP settings. Review every other skill in `.agents/skills/`, and check that each link in `.claude/skills/` leads to one.
- `pnpm-lock.yaml` and `mcp-server/uv.lock`, except to see which packages changed
- Build output and generated files: `dist/`, `.angular/`, `coverage/`, `.turbo/`, and the gitignored `environment.local.ts` files

## Nits

At most three per review. Never about formatting: Prettier and the linter own it.

## Evidence

Every finding names a file and line, and the input or state that makes it fail. No guesses from a name.

## Summary

Start with a count. When nothing needs fixing, say "No findings. Nothing to fix."

## Past misses

Bugs that shipped even though a review ran, with the commit and what should have caught them. When the `change-review` skill changes, review these commits again and check that it finds each bug.

None yet.
