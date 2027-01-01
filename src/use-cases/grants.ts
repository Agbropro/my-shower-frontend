/** Grant expiry helpers: determine if a grant is expired and format
 *  the remaining lifetime for display. All time math in integer ms. */

import type { Grant } from "../domain/types";
import { isZero } from "../domain/decimal";

/** Check if a grant is expired at the given instant.
 *  `expires_at: null` → never expires. */
export function isGrantExpired(grant: Grant, nowMs: number): boolean {
  if (grant.expires_at === null) return false;
  const at = Date.parse(grant.expires_at);
  if (Number.isNaN(at)) return false;
  return nowMs >= at;
}

/** Check if a grant has zero remaining (fully spent). */
export function isGrantSpent(grant: Grant): boolean {
  return isZero(grant.remaining_credits);
}

/** Format remaining lifetime as a compact countdown string.
 *  "0s" "42s" "1m 05s" "29m 59s". Never expires → "never". */
export function formatGrantExpiry(grant: Grant, nowMs: number): string {
  if (grant.expires_at === null) return "never";
  const at = Date.parse(grant.expires_at);
  if (Number.isNaN(at)) return "unknown";
  const remainingMs = at - nowMs;
  if (remainingMs <= 0) return "expired";
  const totalSec = Math.ceil(remainingMs / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

/** A grant is "active" if it has remaining credits and is not expired. */
export function isGrantActive(grant: Grant, nowMs: number): boolean {
  return !isGrantExpired(grant, nowMs) && !isGrantSpent(grant);
}
