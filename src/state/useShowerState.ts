/** Polling state machine. Owns the `ConnectionState` for the main
 *  `/state` endpoint.
 *
 *  Out-of-order protection: each poll is tagged with a monotonically
 *  increasing sequence number. When a poll resolves, it checks whether
 *  its seq is still the latest — if not, the response is dropped
 *  (no state churn from out-of-order arrivals).
 *
 *  The hook is a pure React state machine: all I/O is delegated to
 *  `fetchState` from `api/client.ts`. No optimistic updates.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchState, getPollMs } from "../api/client";
import type { ConnectionState } from "../domain/types";

export interface ShowerStateApi {
  state: ConnectionState;
  asOf: string | null;
  pending: boolean;
  refresh: () => void;
}

export function useShowerState(): ShowerStateApi {
  const [state, setState] = useState<ConnectionState>({ phase: "connecting" });
  const [pending, setPending] = useState(false);
  const seqRef = useRef(0);

  // Mutable "instance" tokens: a poll only touches state if it is the
  // latest poll AND the effect is still mounted.
  // We use two refs that are updated on mount/unmount to check liveness.
  const mountedRef = useRef(false);
  const latestSeqRef = useRef(0);

  const doPoll = useCallback(async () => {
    const seq = ++latestSeqRef.current;
    if (!mountedRef.current) return;
    setPending(true);

    // Abort controller for this poll — abandoned if a new poll starts.
    const ac = new AbortController();

    const result = await fetchState(ac.signal);

    // Drop stale or unmounted responses.
    if (!mountedRef.current || seq !== latestSeqRef.current) {
      ac.abort();
      return;
    }

    ac.abort();

    if (result.ok && result.state !== null) {
      const now = Date.now();
      setState({ phase: "online", value: result.state, at: now });
      setPending(false);
    } else {
      setState((prev) => {
        if (prev.phase === "connecting") return prev;
        return { phase: "offline", value: prev.value, at: prev.at };
      });
      setPending(false);
    }
  }, []);

  const refresh = useCallback(() => {
    void doPoll();
  }, [doPoll]);

  useEffect(() => {
    mountedRef.current = true;
    const interval = getPollMs();
    void doPoll();

    const id = setInterval(() => {
      if (mountedRef.current && !document.hidden) {
        void doPoll();
      }
    }, interval);

    return () => {
      mountedRef.current = false;
      latestSeqRef.current = 0;
      clearInterval(id);
    };
  }, [doPoll]);

  return { state, asOf: extractAsOf(state), pending, refresh };
}

function extractAsOf(s: ConnectionState): string | null {
  if (s.phase === "connecting") return null;
  return s.value.as_of;
}
