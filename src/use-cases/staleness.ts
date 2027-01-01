/** Staleness: is the current snapshot stale relative to now?
 *  A snapshot is "stale" if it is older than STALE_MS — the UI shows
 *  an amber "stale data" banner but keeps rendering the last good values. */

/** Default: a snapshot is stale after 3 seconds without a successful poll. */
export const STALE_MS = 3000;

/** True if the snapshot timestamp is older than `staleMs` (default 3000). */
export function isStale(snapshotAt: number, nowMs: number, staleMs: number = STALE_MS): boolean {
  return nowMs - snapshotAt > staleMs;
}
