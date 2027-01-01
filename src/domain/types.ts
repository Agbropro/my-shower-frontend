/** Domain model for the my-shower backend. Pure types — no I/O, no React.
 *  Decimal money and credits are ALWAYS strings; domain code never parses
 *  them to floats. See docs/FE-HANDOFF.md §5. */

export type ShowerMode = "OFF" | "ON";
export type GrantSource = "PURCHASE" | "CLICK_FAUCET" | "BONUS";
export type LedgerEntryType = "GRANT" | "CONSUME" | "EXPIRE" | "ADJUSTMENT";

/** A decimal string, exactly as the server sends it. Zero may be "0" or "0.00". */
export type DecimalString = string;

export interface Grant {
  id: string;
  source: GrantSource;
  initial_credits: DecimalString;
  remaining_credits: DecimalString;
  purchase_price_paid: DecimalString;
  currency: string;
  created_at: string;
  expires_at: string | null;
}

export interface LedgerEntry {
  id: string;
  idempotency_key: string | null;
  entry_type: LedgerEntryType;
  credit_delta: DecimalString;
  monetary_equivalent: DecimalString;
  currency: string;
  rate_card_version: number;
  created_at: string;
  metadata: Record<string, string | number | null>;
}

export interface ShowerState {
  balance: DecimalString;
  spendable_credits: DecimalString;
  shower_state: ShowerMode;
  currency: string;
  price_per_credit: DecimalString;
  /** Optional in the client model: present in every live response, but the
   *  UI degrades gracefully (hides the base-rate plate) if absent. */
  base_consumption_rate?: DecimalString;
  multiplier: DecimalString;
  rate_card_version: number;
  burn_rate_per_second: DecimalString;
  grants: Grant[];
  as_of: string;
}

export type ConnectionState =
  | { phase: "connecting" }
  | { phase: "online"; value: ShowerState; at: number }
  | { phase: "offline"; value: ShowerState; at: number };

export type ActionResult =
  | { ok: true; message: string; grantedCredits?: DecimalString }
  | { ok: false; message: string; retryable: boolean };
