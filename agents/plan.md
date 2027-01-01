# my-shower-frontend — build plan

Status: ready for implementation. API source of truth:
`/home/agbropro/code/personal/my-shower/docs/FE-HANDOFF.md`.

## 1. Overview

Fresh Vite + React 18 + TypeScript (strict) app in this repo
(`/home/agbropro/code/personal/my-shower-frontend`). An original animated
pixel-art user GUI for the pay-per-shower backend. No UI files in the
backend repo; no backend files are modified.

## 2. Stack

| Concern | Choice |
|---|---|
| Build / dev | Vite 6 + React 18 + TypeScript |
| TS config | `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` (note: exactOptionalPropertyTypes deliberately disabled — optional props without explicit undefined can't be omitted) |
| Decimal math | `big.js` — compare/sign only; display is exact string pass-through |
| Tests | Vitest + React Testing Library + jsdom + user-event; fetch stubbed via `vi.stubGlobal` (no msw) |
| Dev proxy | Vite `/api` → `http://127.0.0.1:8000` (no CORS in dev) |
| Env vars | `VITE_API_BASE` (default `/api/v1`), `VITE_POLL_MS` (default `1000`) |
| Art format | hand-authored SVG layers in `public/art/`, palette-locked, 1:1 replaceable (see `docs/ART_GUIDE.md`) |

Scripts (all present): `dev`, `typecheck` (`tsc --noEmit`), `test`
(`vitest run`), `build` (`tsc --noEmit && vite build`), `preview`.

## 3. Clean architecture (arrows point inward only)

```text
components/    React views: BathhouseApp shell, TitlePlate, HudStrip,
               ShowerStage, ActionDeck, GrantLedger, ActivityLog,
               BannerStack, Footer, LoadingScreen.
                 Presentational only — no fetch, no decimal math,
                 no raw asset paths. Read state hooks + lib formatters + art.
     │  ▲
state/         useShowerState (1s poll, AbortController, seq-drop,
               keep-last-good, online/offline/stale meta, refresh()),
               actionRunner (in-flight guard, per-action key lifecycle,
               results), useLedger (lazy load + own loading/error/empty).
     │  ▲
use-cases/     PURE fns (no I/O, no timers, no React):
               idempotency (key machine: create / keep-for-retry / discard),
               error classification (definitive 4xx vs ambiguous 5xx/network),
               staleness (age → fresh/stale/offline label),
               grant expiry (expires_at vs now → live/expiring/expired).
     │  ▲
domain/        PURE core, ZERO app imports (only big.js):
               ShowerState, Grant, LedgerEntry, ShowerMode, DecimalString;
               decimal sign/cmp helpers; ISO parse + local time + age;
               ApiError with normalized detail lines.
     │  ▲
api/           ADAPTER — the ONLY layer that calls fetch:
               getState, getLedger, topUp, faucet, showerStart (no body),
               showerStop (no body), request builder that emits exactly the
               documented fields (extra="forbid" proof), idempotency key
               maker (crypto.randomUUID + getRandomValues fallback).
     │  ▲
art/           LEAF (imports domain ShowerMode only):
               manifest.ts (typed SpriteEntry[] — single source of truth),
               Sprite.tsx (one entry), Scene.tsx (stack + shared frame
               clock), frames.ts (frame math + reduced-motion).
     │  ▲
lib/           Presentational glue: formatCredits (string-only grouping),
               formatMoney, formatSigned, currency labels.
hooks/         DOM primitives only: useDocumentVisibility,
               usePrefersReducedMotion (no business logic).
styles/        tokens.css (palette + grid tokens ONLY), global.css,
               components.css.
tests/         unit/ (domain, use-cases, api), state/ (poll + actions with
               fake timers), ui/ (RTL component tests), art/ (manifest).
```

Import rules (enforced by review; a `tests/boundaries.test.ts` greps
imports in each dir and fails on violations):
1. `domain/` imports nothing from the app — only `big.js`.
2. `use-cases/` imports `domain/` only.
3. `api/` imports `domain/` (types) only; it is the sole `fetch` caller.
4. `state/` imports `api/`, `use-cases/`, `domain/`, `lib/`, `hooks/`;
   never `components/`.
5. `components/` import `state/` hooks, `art/`, `lib/`, `domain/` types.
   Never `fetch`, never `api/`.
6. `art/` imports `domain/` types (ShowerMode) only — no app state;
   the scene mode arrives as a prop.
7. `hooks/` import nothing outside themselves.

Data flow (single direction, server is authority):
`fetch (api)` → `ShowerState (domain)` → `useShowerState` → `components`.
`click` → `actionRunner` → `api` endpoint → `ActionResult` → UI +
`refresh()`. The UI never mutates displayed server data locally.

## 6. Test matrix (Vitest; transport faked via vi.stubGlobal("fetch"))

`tests/unit/` — domain: decimal grouping pass-through
("0"→"0", "19.00"→"19.00", "1234567.89"→"1,234,567.89", negatives),
sign/compare; time (Z vs +00:00 parse, local format); errors (string
detail → 1 line; pydantic array → `"<loc>: <msg>"` per item; malformed
→ defensive single line; classify by status). use-cases: idempotency key
machine (new click → new key; network/5xx → same key kept; retry keeps
key; 2xx and definitive 4xx → discard); staleness (fresh/stale/offline
boundaries); grant expiry (null → never; past → expired; future within
60s → minutes/seconds). api: topup body exactly `{"amount":"15000",
"idempotency_key":"..."}` with no extra keys; faucet body only
`idempotency_key`; start/stop have NO body; 409/422/500/network map to
ApiError with normalized lines; UUID fallback when
`crypto.randomUUID` is undefined.

`tests/state/` — useShowerState (vi.useFakeTimers): initial poll on
mount; tick every `VITE_POLL_MS`; overlapping poll aborted (seq drop);
hidden tab pauses, resume → immediate poll; failure keeps last snapshot +
`offline` meta + keep retrying; later success recovers; `refresh()`
triggers immediate poll. actionRunner: in-flight dedupe (2 clicks → 1
request); 5xx keeps key, Retry reuses same key; next intentional click →
new key; 409/422 → key discarded + `ActionResult.error` + refresh()
called; success → `ActionResult.success` with `credits_granted` shown as
confirmation only.

`tests/ui/` — RTL + user-event: (1) mocked state renders exact decimal
strings (incl. "0" not "0.00"); (2) 409 string detail + 422 array detail
render as readable text; (3) Start/Stop POST with no body + no optimistic
scene flip before next poll; (4) top-up POST body exact
`{"amount":"15000","idempotency_key":"<uuid>"}`, success notice shows
`credits_granted` without changing the HUD until next poll; (5) ledger
drawer lazily fetches on open, renders rows in server order, empty state
"No activity yet."; (6) scene renders OFF assets while `shower_state`
"OFF" (no water_on frames in DOM), ON frames when "ON"; (7)
reduced-motion → static frame, no frame cycling; (8) manifest test:
every `SpriteEntry.src(mode, n)` resolves to an existing file in
`public/art` with `viewBox="0 0 128 128"` and palette-only fills; (9)
grants: expired grant dimmed + "not spendable", never summed.

## 7. Build order (phases, each ends green)

1. **Scaffold**: package.json, tsconfigs, vite.config, index.html,
   .gitignore, .env.example, src/main.tsx stub, styles/tokens.css.
   Gate: `npm run typecheck`.
2. **Leaf layers**: domain/types + decimal + time + errors; lib/format;
   hooks (visibility, reduced-motion); art/manifest + Scene + Sprite;
   16 SVG assets in public/art. Gate: `npm run typecheck` + manifest test.
3. **api/**: client (request builder, ApiError, key maker), endpoints,
   index facade. Gate: unit tests on request shapes + error mapping.
4. **use-cases/**: idempotency machine, classify, staleness, grant expiry.
   Gate: unit tests.
5. **state/**: useShowerState, actionRunner, useLedger. Gate: state tests
   (fake timers + fake fetch).
6. **components/**: copy, H
udStrip, ShowerStage, ActionDeck,
    GrantLedger, ActivityLog, BannerStack, Footer, LoadingScreen.
    Gate: ui tests + `npm run typecheck`.
7. **docs/**: README.md, docs/ART_GUIDE.md. Gate: `npm run build`,
    full `npm test`, screenshot check in dev against a live backend
    (curl smoke from FE-HANDOFF §10).

## 8. Known backend limitation (documented in README)

`POST /api/v1/shower/start` has a known backend bug:
`AsyncioTicker.start()` may call `asyncio.create_task()` from a sync
route/threadpool and return a `500` with no running event loop. Backend
tests use a manual ticker, so this may not surface in backend tests.

Frontend behavior: handles the 500 gracefully (error banner + retry
offered + `refresh()`), never fakes an ON scene, never starts a
client-side shower simulation, never edits the backend. If the backend
has been fixed, verify live with the FE-HANDOFF §10 curl sequence.
Report the blocker clearly; do not hide it.

## 9. Known limitations & done-gate

Known backend bug (document in README): `POST /api/v1/shower/start` may
500 because `AsyncioTicker.start()` races a threadpool event loop. The
UI handles it with an error banner + retry; it never fakes ON state and
never edits the backend. Verify live against the FE-HANDOFF §10 curl
sequence before declaring start/stop working end-to-end.

Out of scope: ops/control GUI, admin bonus + multiplier controls, auth,
client-side shower simulation of any kind.

Done-gate (all must pass, in order, before "done" is claimed):
1. `npm run typecheck` — zero errors (strict mode).
2. `npm test` — every test in the §6 matrix green.
3. `npm run build` — zero errors; `dist/` produced.
4. Manual: `npm run dev` against a live backend renders real state;
   start/stop/topup/faucet/ledger all work; reduced-motion mode is
   calm; 390px / 768px / 1440px look intentional.

Art swap example (appears in `docs/ART_GUIDE.md` verbatim):
"Replace `public/art/water_off.svg` with your own drawing (same
`viewBox="0 0 128 128"`, same palette tokens) → no code changes →
`npm run test` (manifest test re-validates the path) → `npm run dev`
→ confirm OFF mode shows your new art and ON mode still cycles the
running frames."
