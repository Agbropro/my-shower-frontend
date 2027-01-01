/** Display formatting helpers that glue domain-level formatters to UI
 *  contexts. These are thin wrappers — no logic lives here. */

import { formatCredits, formatMoney, formatSigned } from "../domain/decimal";
import { formatLocalHM, formatLocalTime, relativeAgeMs } from "../domain/time";
import type { DecimalString, Grant, ShowerState } from "../domain/types";
import { formatGrantExpiry, isGrantActive, isGrantExpired, isGrantSpent } from "../use-cases/grants";

/** Format a spendable-credits hero value. */
export function fmtSpendable(v: DecimalString): string {
  return formatCredits(v);
}

/** Format a grant's remaining credits with source label. */
export function fmtGrant(grant: Grant, nowMs: number): string {
  const remaining = formatCredits(grant.remaining_credits);
  const expiry = formatGrantExpiry(grant, nowMs);
  const label = sourceLabel(grant.source);
  if (isGrantExpired(grant, nowMs) && !isGrantSpent(grant)) {
    return `${label} ${remaining} — expired, not spendable`;
  }
  if (isGrantSpent(grant)) {
    return `${label} ${remaining} — fully spent`;
  }
  if (!isGrantActive(grant, nowMs)) {
    return `${label} ${remaining}`;
  }
  return expiry === "never"
    ? `${label} ${remaining} — never expires`
    : `${label} ${remaining} — ${expiry} left`;
}

/** Short label for a grant source. */
function sourceLabel(source: Grant["source"]): string {
  switch (source) {
    case "PURCHASE": return "Purchase";
    case "CLICK_FAUCET": return "Faucet";
    case "BONUS": return "Bonus";
  }
}

/** Format the HUD "updated" line: "as of 14:32:05 (3s ago)". */
export function fmtUpdatedAt(asOfIso: string, nowMs: number): string {
  const at = Date.parse(asOfIso);
  if (Number.isNaN(at)) return "unknown";
  const age = relativeAgeMs(at, nowMs);
  const hm = formatLocalHM(at);
  return `as of ${hm} (${age} ago)`;
}

/** Format a ledger row's timestamp. */
export function fmtLedgerTime(iso: string): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return "—";
  return formatLocalTime(at);
}

/** Format a ledger row's monetary equivalent. */
export function fmtMonetary(currency: string, v: DecimalString): string {
  return formatMoney(currency, v);
}

/** Format a signed credit delta. */
export function fmtDelta(v: DecimalString): string {
  return formatSigned(v);
}

/** Format the burn rate display. */
export function fmtBurn(v: DecimalString): string {
  return formatCredits(v);
}

/** Format the multiplier + rate card version chip. */
export function fmtRateCard(multiplier: DecimalString, version: number): string {
  return `v${version} · ×${formatCredits(multiplier)}`;
}

/** Format a price per credit. */
export function fmtPrice(currency: string, price: DecimalString): string {
  return formatMoney(currency, price);
}
