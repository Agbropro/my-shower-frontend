/** Minimal fetch-based API client. No framework, no interceptors.
 *  - JSON in, JSON out.
 *  - Errors are normalized into ApiErrorView.
 *  - `idempotency_key` is added to every mutating body.
 */

import type { ShowerState, LedgerEntry, DecimalString } from "../domain/types";
import { classifyStatus, fromResponse, fromNetworkError } from "../domain/errors";
import type { ApiErrorView, ErrorKind } from "../domain/errors";

export { makeKey, newKeySlot, onNewClick, onAmbiguousError, onSuccess, onDefinitiveError, keepKeyOnKind } from "../use-cases/idempotency";
export type { KeySlot } from "../use-cases/idempotency";

export interface PollResponse {
  ok: boolean;
  state: ShowerState | null;
  error: ApiErrorView | null;
}

export interface LedgerResponse {
  ok: boolean;
  entries: LedgerEntry[] | null;
  error: ApiErrorView | null;
}

export interface ActionResponse<T> {
  ok: boolean;
  data: T | null;
  error: ApiErrorView | null;
  kind: ErrorKind;
}

/* ── env accessors ────────────────────────────────────────────────────────── */

function getApiBase(): string {
  const env = import.meta.env;
  const base = env.VITE_API_BASE;
  return typeof base === "string" && base.length > 0 ? base : "/api/v1";
}

export function getPollMs(): number {
  const env = import.meta.env;
  const raw = env.VITE_POLL_MS;
  const n = raw !== undefined ? Number(raw) : 1000;
  return Number.isFinite(n) && n > 0 ? n : 1000;
}

/* ── GET /state ─────────────────────────────────────────────────────────── */

export async function fetchState(signal?: AbortSignal): Promise<PollResponse> {
  const url = `${getApiBase()}/state`;
  try {
    const res = await fetch(url, { method: "GET", signal });
    if (res.ok) {
      const json: unknown = await res.json();
      return { ok: true, state: json as ShowerState, error: null };
    }
    let body: unknown;
    try { body = await res.json(); } catch { body = null; }
    return { ok: false, state: null, error: fromResponse(res, body) };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, state: null, error: fromNetworkError(msg) };
  }
}

/* ── GET /ledger ────────────────────────────────────────────────────────── */

export async function fetchLedger(signal?: AbortSignal): Promise<LedgerResponse> {
  const url = `${getApiBase()}/ledger`;
  try {
    const res = await fetch(url, { method: "GET", signal });
    if (res.ok) {
      const json: unknown = await res.json();
      return { ok: true, entries: json as LedgerEntry[], error: null };
    }
    let body: unknown;
    try { body = await res.json(); } catch { body = null; }
    return { ok: false, entries: null, error: fromResponse(res, body) };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, entries: null, error: fromNetworkError(msg) };
  }
}

/* ── POST /topup ────────────────────────────────────────────────────────── */

export async function topUp(
  amount: DecimalString,
  key: string
): Promise<ActionResponse<{ credits_granted: DecimalString }>> {
  const url = `${getApiBase()}/topup`;
  const body = JSON.stringify({ amount, idempotency_key: key });
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    let parsed: unknown;
    try { parsed = await res.json(); } catch { parsed = null; }
    if (res.ok) {
      return { ok: true, data: parsed as { credits_granted: DecimalString }, error: null, kind: "definitive" };
    }
    const err = fromResponse(res, parsed);
    return { ok: false, data: null, error: err, kind: classifyStatus(res.status) };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, data: null, error: fromNetworkError(msg), kind: "network" };
  }
}

/* ── POST /faucet ───────────────────────────────────────────────────────── */

export async function faucetClaim(
  key: string
): Promise<ActionResponse<{ credits_granted: DecimalString }>> {
  const url = `${getApiBase()}/faucet`;
  const body = JSON.stringify({ idempotency_key: key });
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    let parsed: unknown;
    try { parsed = await res.json(); } catch { parsed = null; }
    if (res.ok) {
      return { ok: true, data: parsed as { credits_granted: DecimalString }, error: null, kind: "definitive" };
    }
    const err = fromResponse(res, parsed);
    return { ok: false, data: null, error: err, kind: classifyStatus(res.status) };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, data: null, error: fromNetworkError(msg), kind: "network" };
  }
}

/* ── POST /shower/start ─────────────────────────────────────────────────── */

export async function showerStart(): Promise<ActionResponse<{ status: string }>> {
  const url = `${getApiBase()}/shower/start`;
  try {
    const res = await fetch(url, { method: "POST" });
    let parsed: unknown;
    try { parsed = await res.json(); } catch { parsed = null; }
    if (res.ok) {
      return { ok: true, data: parsed as { status: string }, error: null, kind: "definitive" };
    }
    const err = fromResponse(res, parsed);
    return { ok: false, data: null, error: err, kind: classifyStatus(res.status) };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, data: null, error: fromNetworkError(msg), kind: "network" };
  }
}

/* ── POST /shower/stop ──────────────────────────────────────────────────── */

export async function showerStop(): Promise<ActionResponse<{ status: string }>> {
  const url = `${getApiBase()}/shower/stop`;
  try {
    const res = await fetch(url, { method: "POST" });
    let parsed: unknown;
    try { parsed = await res.json(); } catch { parsed = null; }
    if (res.ok) {
      return { ok: true, data: parsed as { status: string }, error: null, kind: "definitive" };
    }
    const err = fromResponse(res, parsed);
    return { ok: false, data: null, error: err, kind: classifyStatus(res.status) };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, data: null, error: fromNetworkError(msg), kind: "network" };
  }
}
