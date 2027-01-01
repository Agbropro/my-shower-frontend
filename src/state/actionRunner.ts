/** Action runner: orchestrates a user-initiated API call with the full
 *  idempotency-key lifecycle:
 *
 *  1. New click → fresh key via `onNewClick` (new UUID).
 *  2. Network/5xx (ambiguous) → keep the key, allow retry.
 *  3. 2xx / definitive 4xx → key consumed/discarded, allow new click.
 *
 *  After a definitive error or success, `refresh()` is called so the
 *  next poll picks up server-side changes immediately.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { KeySlot } from "../use-cases/idempotency";
import { onNewClick, onSuccess, onDefinitiveError, keepKeyOnKind } from "../use-cases/idempotency";
import type { ErrorKind } from "../domain/errors";
import type { ApiErrorView } from "../domain/errors";
import type { ActionResult, DecimalString } from "../domain/types";

export interface ActionRunnerApi {
  inFlight: boolean;
  error: ApiErrorView | null;
  success: ActionResult | null;
  run: (fn: (key: string) => Promise<{ ok: boolean; data: unknown; error: ApiErrorView | null; kind: ErrorKind }>) => void;
  retry: () => void;
  dismiss: () => void;
}

type ActionFn = (key: string) => Promise<{ ok: boolean; data: unknown; error: ApiErrorView | null; kind: ErrorKind }>;

export function useActionRunner(refresh: () => void): ActionRunnerApi {
  const [slot, setSlotState] = useState<KeySlot>({ key: null, inFlight: false });
  const [error, setError] = useState<ApiErrorView | null>(null);
  const [success, setSuccess] = useState<ActionResult | null>(null);
  const slotRef = useRef(slot);
  const fnRef = useRef<ActionFn | null>(null);

  // Single point of mutation: every slot change goes through here so
  // the ref and the React state always stay in sync.
  const setSlot = useCallback((next: KeySlot) => {
    slotRef.current = next;
    setSlotState(next);
  }, []);

  // Keep a ref to `refresh` so the execute callback never goes stale.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  const execute = useCallback(async (key: string) => {
    const fn = fnRef.current;
    if (fn === null) return;
    const result = await fn(key);

    if (result.ok) {
      setSlot(onSuccess(slotRef.current));
      setError(null);
      const data = result.data as Record<string, unknown>;
      const granted = data.credits_granted as DecimalString | undefined;
      const status = data.status as string | undefined;
      const msg =
        granted !== undefined
          ? `Granted ${granted} credits.`
          : status === "started"
            ? "Shower started."
            : status === "stopped"
              ? "Shower stopped."
              : "Done.";
      setSuccess({
        ok: true,
        message: msg,
        ...(granted !== undefined ? { grantedCredits: granted } : {}),
      });
      refreshRef.current();
    } else {
      const kind = result.kind;
      const keep = keepKeyOnKind(kind);
      // keep: retain the key, release the in-flight flag so retry can proceed.
      if (keep) setSlot({ ...slotRef.current, inFlight: false });
      else setSlot(onDefinitiveError(slotRef.current));
      if (!keep) refreshRef.current();
      setError(result.error);
      setSuccess(null);
    }
  }, [setSlot]);

  const run = useCallback((fn: ActionFn) => {
    if (slotRef.current.inFlight) return;
    const fresh = onNewClick(slotRef.current);
    const next = { key: fresh.key, inFlight: true };
    setSlot(next);
    fnRef.current = fn;
    void execute(fresh.key ?? "");
  }, [execute, setSlot]);

  const retry = useCallback(() => {
    const current = slotRef.current;
    if (current.inFlight || current.key === null) return;
    setSlot({ ...current, inFlight: true });
    void execute(current.key);
  }, [execute, setSlot]);

  const dismiss = useCallback(() => {
    setError(null);
    setSuccess(null);
    setSlot({ key: null, inFlight: false });
    fnRef.current = null;
  }, [setSlot]);

  return { inFlight: slot.inFlight, error, success, run, retry, dismiss };
}