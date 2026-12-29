# VOID://INDEX

A retro CRT terminal portal for all your Vercel-hosted apps. Public visitors can browse, search, and launch apps from an interactive 3D wireframe constellation (or a classic terminal table). Owner mode lets you curate titles, descriptions, tags, colours, visibility, and manual links.

Built with **Vite + vanilla JS + Three.js**, plus a Vercel serverless function at `api/catalog.js`.

## Quick start (local)

```powershell
npm install
npm run dev
```

Open `http://localhost:4173`. Without any env vars you get the seeded local catalog from `src/data/fallback-apps.json`, and owner edits persist to `.data/overrides.json`.

To connect your real Vercel projects and Blob storage locally, copy `.env.example` to `.env.local` and fill in the values, then restart `npm run dev`.

## Deploy to Vercel

1. Create a personal Vercel API token at <https://vercel.com/account/tokens> (read access is enough).
2. In Vercel → **Storage** → **Create Store** → **Blob** (Private access works), then connect it to this project with a read-write token env var.
3. In Vercel → **Settings** → **Environment Variables**, add:
   - `VERCEL_TOKEN` — your API token
   - `ADMIN_PASSCODE` — a strong passcode for owner mode
   - `BLOB_READ_WRITE_TOKEN` — from the Blob store (or connect the store via OIDC)
   - `VERCEL_TEAM_ID` — only if your projects are under a team
   - `BLOB_ACCESS=public` — only if the Blob store is Public
4. Deploy (`npx vercel` or import the repo in the Vercel dashboard).

Everything under `api/` runs server-side; none of these secrets are included in the browser bundle.

## Commands

Type in the terminal (press `/` to focus it):

| Command | Description |
| --- | --- |
| `help` | Show all commands |
| `ls [tag]` | Print the index (optionally filtered) |
| `search <text>` / `filter <tag\|clear>` | Filter both the 3D grid and list view |
| `open <name\|id>` | Launch an app in a new tab |
| `focus <name\|id>` | Fly the camera to a node |
| `view grid\|list` | Switch display mode |
| `panels [left\|right\|hide\|show]` | Collapse/expand side panels (`Ctrl+1`, `Ctrl+2`, `Ctrl+0`) |
| `theme green\|amber\|cyan\|light\|dark` | Change display theme (phosphor, paper, or monochrome dark) |
| `reset` | Clear filters and reset camera |
| `sync` | Re-fetch deployments from Vercel |
| `sound on\|off` | Toggle optional CRT hum and UI audio (off by default) |
| `glitch` / `pulse` / `reboot` | Trigger a CRT glitch, hub shockwave, or boot sequence replay |
| `whoami` | Show connection and permission status |
| `auth <passcode>` | Unlock owner mode (or click `[ AUTH ]`) |
| `add <name> <https://url>` | Owner: create a manual node |
| `edit <id>` | Owner: open the metadata editor |
| `hide` / `show` / `feature` / `unfeature <id>` | Owner: quick visibility and featured toggles |
| `clear` | Clear terminal output |

**3D controls:** drag to orbit, scroll to zoom, click a node to focus it, double-click to launch, `1`–`9` to focus a node, `Esc` to reset. Shareable `#app=<id>` links auto-focus a node on load. Both side panels dock at the bottom, collapsed by default (blinking `▲` expands; `Ctrl+1` / `Ctrl+2` / `Ctrl+0`). On mobile or when WebGL / reduced motion is unavailable, the app defaults to the accessible list view.

## How syncing works

`GET /api/catalog` fetches your Vercel projects (`/v9/projects`), merges overrides from Vercel Blob (`void-index-overrides.json`), and returns the visible app list. Deploying a new Vercel project automatically adds it to the portal within the cache window (5 minutes; `sync` bypasses the cache). Overrides can rename, describe, tag, recolour, feature, hide, or override the URL of any project, and can also define standalone manual links.

Only projects with a **public production alias** are shown. The sync deliberately avoids hashed deployment URLs (`*-<hash>-*.vercel.app`), `-git-*` branch aliases, and `*<team>-projects.vercel.app` aliases, since those are gated behind Vercel Authentication and redirect visitors to a sign-in page. If a project is protected, promote it to production (`vercel --prod`) or set a custom/public domain, or add a `url` override for a public address.

`POST /api/catalog` requires `x-admin-passcode` matching `ADMIN_PASSCODE` and supports `patch`, `save`, `delete`, and `verify`. URLs in overrides are validated to `https://` (or `http://localhost`), and passcode checks use SHA-256 + `timingSafeEqual` with a simple per-IP attempt limit.

## Files

| Path | Purpose |
| --- | --- |
| `index.html`, `src/styles.css` | CRT shell, themes, panel & list layout |
| `src/scene.js` | Three.js wireframe void, nodes, raycasting, camera |
| `src/terminal.js` | Command parser, history, autocomplete |
| `src/ui.js`, `src/state.js`, `src/api.js`, `src/main.js` | UI rendering, state, client API, orchestration |
| `src/data/fallback-apps.json` | Seed catalog for local development |
| `server/catalog-core.js` | Vercel API sync, Blob/local overrides, auth & validation |
| `api/catalog.js` | Serverless GET/POST handler (also mounted in Vite dev) |
| `vite.config.js` | Vite config + dev `/api/catalog` middleware |
