# my-shower-frontend — serving the frontend & wiring it to the backend

**Status:** post-build follow-up. The build is complete (typecheck / 124 tests
/ `vite build` all green). This plan is "how do I serve it and wire it to the
backend".

**Conclusion up front:** `npm run dev` and `npm run build && npm run preview`
already wire up correctly via the Vite proxy (both inherit `server.proxy`
from `vite.config.ts`). The open question is **which serving mode to
document**, not whether a config change is required.

---

## 1. Situation

The browser needs to make API calls to the backend on every poll (
`GET /api/v1/state` each second for the HUD, plus the user-triggered
`POST /topup`, `/faucet`, `/shower/start`, `/shower/stop`, and the
lazy `GET /ledger`). Two ways to bridge browser ↔ backend:

1. **CORS** — the backend explicitly allows the browser origin. The
   browser goes *directly* to the backend over a different origin.
   Needs `VITE_API_BASE=<backend full URL>` baked at build.
2. **Reverse proxy** — a small server in front of the frontend (Vite
   in this project) takes the browser's request at e.g.
   `http://localhost:4173/api/v1/state`, forwards it to the backend on
   `:8000` on the server side, and relays the response. The browser
   stays same-origin. No CORS needed, no preflight, no env var changes.

This project uses **approach 2**: `vite.config.ts` has

```ts
server: {
  port: 5173,
  proxy: { "/api": { target: "http://127.0.0.1:8000", changeOrigin: false } },
},
```

and the browser fetches `/api/v1/state` — Vite's middleware intercepts
the `/api/` prefix and forwards it to `:8000`.

### Verification — does `vite preview` actually proxy?

Read from `node_modules/vite/dist/node/chunks/dep-Cohbwjf9.js`
(Vite 6.4.6, the installed version):

```js
// resolvePreviewOptions — lines 48551-48562
function resolvePreviewOptions(preview2, server) {
  return {
    ...
    proxy: preview2?.proxy ?? server.proxy,   // ← the line we care about
    ...
  };
}

// preview(...) — line 48636
const { proxy } = config.preview;
if (proxy) {
  app.use(proxyMiddleware(httpServer, proxy, config));
}
```

`vite preview` reads `preview.proxy` and **falls back to `server.proxy`**
when unset. Since `vite.config.ts` only defines `server.proxy`, the
preview server inherits it. Both `npm run dev` and `vite preview` run
the exact same `/api/* → :8000` bridge.

**Empirical check** (no test needed):

```sh
# start backend
cd ../my-shower && python3 -u -m main
# build + preview
cd ../my-shower-frontend && npm run build && npx vite preview --port 4173 &
# hit the preview-only bridge
curl -s http://127.0.0.1:4173/api/v1/state | head -c 80
# expect: {"balance":"19.00","spendable_credits":"19.00",...}
```

If that curl returns JSON from the backend, the bridge works in preview
mode. If it returns the SPA HTML or 404, we would need to set
`preview.proxy` separately. With the source above we know it works — the
fallback is unconditional.

## 2. The four serving modes, ranked

| # | Mode | Setup | Good for | Limitation |
|---|---|---|---|---|
| A | **vite dev** | `npm run dev` on `:5173` | iterating on the GUI | dev server is slow, no minification, HMR-specific |
| B | **vite preview** | `npm run build; npx vite preview` on `:4173` | local smoke of the *production* bundle | still runs through Node |
| C | **static host + proxy** (nginx / Caddy / `serve` + a small reverse proxy) | `npm run build`, copy `dist/` to the web root, put `location /api/ { proxy_pass ... }` in the host config | real deploy | needs a server / sysadmin |
| D | **CORS / cross-origin** (no proxy) | `VITE_API_BASE=https://backend.example.com/api/v1 npm run build` | frontend and backend on different hosts | needs a CORS middleware on the backend (not in scope for `my-shower`) |

The recommendation: **document A + B in the README as the day-to-day story
(C for production, D as an option)**. No code change required.

## 3. Files to touch

| File | Change |
|---|---|
| `my-shower-frontend/README.md` | Rewrite the Serving section to document the 4 modes + the verify-curl set. (~60 lines, minor) |
| `my-shower-frontend/.env.example` | One-line comment block at the top explaining `VITE_API_BASE` / `VITE_POLL_MS` are baked at build, with the default `/api/v1` + proxy being the zero-config path. (~5 lines) |
| `my-shower/README.md` | One short section "serving the frontend" pointing to `my-shower-frontend/README.md`, plus a one-paragraph note about CORS needing a backend change if Mode D is chosen. (~10 lines) |
| `agents/plan.md` | Pointer to this file. |

**No changes to `vite.config.ts`, no changes to `src/`, no changes to tests.**

## 4. Proposed content

### 4.1 `README.md` — new "Serving" section

The existing sections (What it is / Quick start / API map / Scripts / Layout)
are mostly fine; we add a richer "Serving" section. Sketched:

> ### Serving modes
>
> The GUI needs to make API calls to the backend on every poll and on every
> user action. We bridge browser and backend with a **Vite reverse proxy**
> (`/api/* → 127.0.0.1:8000`); the browser stays same-origin, no CORS needed,
> no env vars.
>
> **Mode A — `vite dev` (iterating on the GUI)**
>
> ```sh
> # terminal 1 — backend on :8000
> cd ../my-shower && python3 -u -m main
> # terminal 2 — frontend on :5173
> cd my-shower-frontend && npm run dev
> # open http://localhost:5173
> ```
>
> **Mode B — `vite preview` (smoke the production bundle locally)**
>
> ```sh
> # terminal 1 — backend on :8000
> cd ../my-shower && python3 -u -m main
> # terminal 2 — build + preview on :4173
> cd my-shower-frontend
> npm run build
> npx vite preview --port 4173
> # open http://localhost:4173
> ```
>
> `vite preview` inherits the same `server.proxy` as `vite dev` — see
> `node_modules/vite/dist` `resolvePreviewOptions` for the fallback
> behavior. You can verify either mode with:
>
> ```sh
> curl -s http://127.0.0.1:5173/api/v1/state | head -c 80   # dev
> curl -s http://127.0.0.1:4173/api/v1/state | head -c 80   # preview
> curl -s http://127.0.0.1:8000/api/v1/state | head -c 80   # direct
> ```
>
> All three must return the same JSON.
>
> **Mode C — real deploy (static host + reverse proxy)**
>
> ```sh
> cd my-shower-frontend && npm run build
> # copy dist/ to your web server's root (nginx serving path)
> ```
> Serve `dist/` from any static host. The host must also forward `/api/*`
> to the backend:
>
> ```nginx
> # nginx.conf (example)
> server {
>   listen 80;
>   location / { root /srv/my-shower/dist; try_files $uri /index.html; }
>   location /api/ { proxy_pass http://127.0.0.1:8000; }
> }
> ```
>
> The default `VITE_API_BASE=/api/v1` means the bundle's fetch calls
> line up with the `/api/` prefix nginx forwards.
>
> **Mode D — different host (cross-origin)**
>
> If the frontend and backend must live on different origins, set the API
> base at **build** time and add a CORS middleware to the backend:
>
> ```sh
> VITE_API_BASE=https://backend.example.com/api/v1 npm run build
> ```
>
> The backend is not CORS-ready today. Add:
>
> ```python
> # main.py (my-shower)
> from fastapi.middleware.cors import CORSMiddleware
> app.add_middleware(CORSMiddleware,
>   allow_origins=["https://frontend.example.com"],
>   allow_methods=["*"], allow_headers=["*"])
> ```
>
> (Out of scope for the my-shower backend today; this is the one change
> you'd need to make.)

### 4.2 `.env.example` — top comment block

```
# VITE_API_BASE (default /api/v1) and VITE_POLL_MS (default 1000) are
# baked into the bundle at build time. With the default VITE_API_BASE
# and the Vite proxy in vite.config.ts, you need no .env at all for
# `vite dev` or `vite preview`. To point at a different backend, set
# VITE_API_BASE when running `npm run build`:
#
#   VITE_API_BASE=https://backend.example.com/api/v1 npm run build
#
# Mode D (cross-origin) requires a CORS middleware on the backend.
# See README.md "Serving modes" for the full story.
```

### 4.3 `my-shower/README.md` — new trailing section

```
## Serving the frontend

The user-facing GUI lives in the sibling `my-shower-frontend/` repo. It uses
a Vite reverse proxy (`/api/* → :8000`) so no CORS is needed for local
dev/preview. See `my-shower-frontend/README.md` for the four serving modes
(vite dev, vite preview, nginx, cross-origin).

If you ever deploy the frontend on a *different origin* than the backend,
the backend needs a CORS middleware (FastAPI's `CORSMiddleware` is one line).
This is not configured today.
```

### 4.4 `agents/plan.md` — add a final section

```
## 7. Post-build: serving & wiring

The build is complete. To *serve the frontend and wire it to the backend*,
see the "Serving modes" section of `my-shower-frontend/README.md`. The Vite
proxy (`vite.config.ts` `server.proxy`) is the bridge; `vite preview`
inherits it via Vite 6's `resolvePreviewOptions` fallback
(`preview.proxy ?? server.proxy`), so both `npm run dev` and
`npm run build && npx vite preview` work with zero env/config changes.
```

## 5. Verification checklist

After the README changes, the following is the user's acceptance path:

1. Backend runs: `cd ../my-shower && python3 -u -m main` → responds on :8000.
2. Dev mode serves and talks to the backend:
   - `curl -s http://127.0.0.1:5173/api/v1/state` returns JSON.
   - `npm run dev` on :5173 → open the browser, HUD shows the live balance,
     click all four buttons, scene reacts.
3. Preview mode serves the production bundle *and* talks to the backend:
   - `npm run build` → produces `dist/`.
   - `npx vite preview --port 4173` → `curl -s http://127.0.0.1:4173/api/v1/state`
     returns the same JSON as `:8000`/`/api/v1/state`.
   - Browser at :4173 works identically to :5173.
4. Nginx config from README (optional, Mode C) parses and serves the
   `dist/` with a working `/api/` forward. This is a manual check on the
   deploy target — not automated here.
5. Backend code unchanged: `git -C ../my-shower diff` is empty.

## 6. Things explicitly NOT in scope

- **CORS middleware on the backend.** Only needed for Mode D. Document the
  change path (one code block in README) but don't touch the backend.
- **HTTPS / TLS termination.** Real deploy concern; the nginx snippet covers
  it implicitly. Not in this plan.
- **Auth token injection.** No auth surface on the backend today.
- **Offline / PWA / service worker.** The "connection lost" banner is the
  offline story today.
- **Source code changes.** The proxy already works; the only changes are
  documentation + one env example.

## 7. Known limitations (carried from the build, no change)

- `/shower/start` 500 race on the backend is documented. Handoff
  FE-HANDOFF.md §7 says it's been fixed but we flag it as a known flag.
- Backend is in-memory (`workers=1`). Documented in `my-shower/README.md`.