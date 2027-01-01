/** Timestamp helpers. ISO-8601 in ("Z" or "+00:00") → epoch ms + local display.
 *  Parsing is tolerant: a failure returns null, never throws. */

/** Parse an ISO-8601 timestamp to epoch ms. null on failure. */
export function parseIso(iso: string): number | null {
  if (typeof iso !== "string" || iso.length === 0) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
}

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Format epoch ms in the user's local timezone as HH:MM:SS (24h). */
export function formatLocalTime(epochMs: number): string {
  const d = new Date(epochMs);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/** Compact local "HH:MM" for chips/footers. */
export function formatLocalHM(epochMs: number): string {
  return formatLocalTime(epochMs).slice(0, 5);
}

/**
 * Elapsed whole seconds between `then` and `now`, floored at 0.
 * Uses integer math only (no float money involved).
 */
export function secondsSince(thenMs: number, nowMs: number): number {
  const s = Math.floor((nowMs - thenMs) / 1000);
  return s < 0 ? 0 : s;
}

/** Human relative elapsed: "0s" "42s" "3m" "1h 12m". */
export function relativeAgeMs(thenMs: number, nowMs: number): string {
  const s = secondsSince(thenMs, nowMs);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}