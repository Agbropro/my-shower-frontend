/** Lazy ledger fetch: the drawer/dialog requests `/ledger` only when
 *  opened. Returns a loading state, the entries (server order — never
 *  re-sorted client-side), or an error with retry.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchLedger } from "../api/client";
import type { LedgerEntry } from "../domain/types";
import type { ApiErrorView } from "../domain/errors";

export interface LedgerApi {
  loading: boolean;
  entries: LedgerEntry[] | null;
  error: ApiErrorView | null;
  fetch: () => void;
}

export function useLedger(open: boolean): LedgerApi {
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<LedgerEntry[] | null>(null);
  const [error, setError] = useState<ApiErrorView | null>(null);
  const ref = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchLedger();
    if (!ref.current) return;
    setLoading(false);
    if (result.ok && result.entries !== null) {
      setEntries(result.entries);
    } else {
      setEntries(null);
      setError(result.error);
    }
  }, []);

  useEffect(() => {
    if (open) {
      ref.current = true;
      if (entries === null && error === null && !loading) {
        void load();
      }
    }
  }, [open, entries, error, loading, load]);

  useEffect(() => {
    return () => { ref.current = false; };
  }, []);

  return { loading, entries, error, fetch: load };
}
