# my-shower-frontend

A pixel-art browser GUI for the [my-shower](../my-shower) pay-per-shower backend.
One screen, one state: the HUD, a living shower scene, and every action the
end user can take.

## Stack

| Layer     | Tech                    |
| --------- | ----------------------- |
| Build     | Vite 6 + TypeScript 5.7 |
| UI        | React 18 (functional, no routing state machine) |
| Tests     | Vitest + @testing-library/react + jsdom |
| Decimals  | big.js (compare/sign only — display is pass-through) |
| Art       | Hand-authored inline SVG (no canvas, no PNG) |

No backend modifications. No UI files in the backend repo. No game engine.

## Quick start

### 1 — Run the backend

```sh
cd ../my-shower
python3 -m venv .venv && source .venv/bin/activate
python3 -m pip install -e .
# In-memory state: workers=1 required
python3 -m uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1
```

If you don't have the backend locally, the GUI will show a "Connection
lost" banner and still render on the last-good snapshot (or the loading
screen on first paint).

### 2 — Run this frontend

```sh
npm install
npm run dev
# → open http://localhost:5173
```

The Vite dev server proxies `/api` → `http://127.0.0.1:8000`, so the
default `VITE_API_BASE=/api/v1` works with zero configuration.

For a different backend location:

```sh
cp .env.example .env.local
# edit VITE_API_BASE, e.g. http://10.0.0.5:8000/api/v1
```

### Scripts

| Command             | What it does                              |
| ------------------- | ----------------------------------------- |
| `npm run dev`       | Vite dev server (HMR + /api proxy)       |
| `npm run typecheck` | `tsc --noEmit` (strict)                   |
| `npm test`          | Vitest — 124 tests (unit, api, state, ui, art) |
| `npm run build`     | typecheck + Vite production build to `dist/` |
| `npm run preview`   | Serves the production bundle locally     |

## API rules (enforced)

- **Decimal strings only.** The client never parses, formats, or re-serialises
  money. `big.js` is used strictly for `compare` and `sign` (grant expiry,
  zero checks). Every displayed number is the exact string the server sent —
  `"19.00"` renders as `"19.00"`, `"0"` renders as `"0"`.

- **No optimistic UI.** A click never mutates local state; the next `1 s`
  poll is the source of truth. Scene frames, HUD values, and the ON/OFF
  indicator all come from the latest `GET /state` snapshot.

- **Polling.** `GET /state` every `VITE_POLL_MS` (default `1000 ms`).
  In-flight responses are tagged with a monotonically increasing sequence
  number; stale arrivals are discarded. The loop pauses when the tab is
  hidden. On network/5xx the last-good snapshot is kept and an "offline"
  banner shown — the UI never zeroes the balance before the first success.

- **Idempotency keys.**
  - New user action (click) → fresh `crypto.randomUUID()`.
  - Network failure or 5xx (ambiguous) → **reuse** the same key on retry.
  - 4xx definitive (409, 422, …) or 2xx → key **consumed/discarded**.
  - `POST /shower/start` and `POST /shower/stop` send **no body** at all.
  - `POST /topup` sends exactly `{ "amount": "15000", "idempotency_key": "…" }`.
  - `POST /faucet` sends exactly `{ "idempotency_key": "…" }`.

- **Error display.** `409 {detail: "Shower is already ON"}` renders the
  verbatim string in an `role="alert"` banner. `422` pydantic arrays render
  one line per item (`body.amount: Value error, must be positive`).

## Project layout

```
src/
  domain/       Pure types, decimal helpers, error normalisation, time utils
  use-cases/    Idempotency-key lifecycle, grant queries, staleness policy
  api/          Fetch wrappers (exact body shapes, AbortController)
  state/        React hooks: useShowerState (poll), useActionRunner (click),
                useLedger (lazy drawer fetch)
  components/   Presentation: BathhouseApp, HudStrip, ActionDeck, Scene,
                GrantList, LedgerDrawer, BannerStack, Footer, LoadingScreen,
                copy (all user-facing strings)
  art/          Art manifest (SPHERE), frames (8fps clock), Scene/Sprite,
                26 SVG files in public/art/
  hooks/        DOM primitives: useDocumentVisibility, usePrefersReducedMotion
  lib/          Display glue: format functions (grouping only, never re-parse)
  styles/       tokens.css (CSS custom props), global.css, components.css
tests/
  unit/         decimal, time, errors, idempotency, grants, staleness
  api/          client.ts — exact body assertions, error mapping
  state/        useShowerState (poll, seq, visibility), useActionRunner (key lifecycle)
  ui/           RTL component tests for BathhouseApp, HudStrip
  art/          manifest.test.ts — asset coverage, palette, viewBox
```

## Known limitations

- **Backend `/shower/start` 500 race.** The handoff documents that the async
  route handlers were fixed, but if you still see a 500 immediately after a
  start/stop click the UI will show the error verbatim and **not** flip the
  scene. The next poll reconciles automatically.

- **In-memory backend.** Restarting the backend resets all state (balance,
  grants, ledger). Run with `workers=1`.

- **No auth, no persistence, no ops GUI.** Out of scope per the handoff.

## Smoke test (curl)

```sh
BASE=http://127.0.0.1:8000

curl -s $BASE/healthz
curl -s $BASE/api/v1/state
curl -s -X POST $BASE/api/v1/topup \
  -H 'content-type: application/json' \
  -d '{"amount":"15000","idempotency_key":"smoke-topup-1"}'
curl -s -X POST $BASE/api/v1/faucet \
  -H 'content-type: application/json' \
  -d '{"idempotency_key":"smoke-faucet-1"}'
curl -s $BASE/api/v1/state
curl -s -X POST $BASE/api/v1/shower/start
curl -s $BASE/api/v1/state   # after ~1s balance should drop by burn rate
curl -s -X POST $BASE/api/v1/shower/stop
curl -s $BASE/api/v1/ledger
```