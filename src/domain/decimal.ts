/** Decimal string helpers. big.js for compare/sign only. Display is
 *  pass-through: exact server string rendered unchanged (optional
 *  thousands-grouping on integer part via pure string ops). */
import Big from "big.js";
import type { DecimalString } from "./types";

function safeSigned(v: DecimalString): -1 | 0 | 1 {
  try {
    const b = new Big(v);
    if (b.gt(0)) return 1;
    if (b.lt(0)) return -1;
    return 0;
  } catch {
    return 0;
  }
}

/** Add comma thousands separator to integer part only. Pure string ops. */
export function groupThousands(v: DecimalString): string {
  const sign = v.startsWith("-") ? "-" : "";
  const body = sign ? v.slice(1) : v;
  const dot = body.indexOf(".");
  const intPart = dot >= 0 ? body.slice(0, dot) : body;
  const fracPart = dot >= 0 ? body.slice(dot) : "";
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return sign + grouped + fracPart;
}

/** Is the decimal string zero? "0", "0.00", "-0" all count. */
export function isZero(v: DecimalString): boolean {
  return safeSigned(v) === 0;
}

/** Is the decimal string positive (strictly > 0)? */
export function isPositive(v: DecimalString): boolean {
  return safeSigned(v) > 0;
}

/** Display a credits value. Groups integer part, keeps fraction exact. */
export function formatCredits(v: DecimalString): string {
  return groupThousands(v);
}

/** Display a signed delta. "12.5" → "+12.5"; "-3" → "-3"; "0" → "+0". */
export function formatSigned(v: DecimalString): string {
  const sign = v.startsWith("-") ? "" : "+";
  return sign + groupThousands(v);
}

/** Display a monetary value with currency code. "19.00" + "IDR" → "IDR 19.00". */
export function formatMoney(currency: string, v: DecimalString): string {
  return `${currency} ${groupThousands(v)}`;
}

/** Compare two decimal strings. Returns -1, 0, or 1. */
export function compareDecimals(a: DecimalString, b: DecimalString): -1 | 0 | 1 {
  try {
    const ba = new Big(a);
    const bb = new Big(b);
    if (ba.lt(bb)) return -1;
    if (ba.gt(bb)) return 1;
    return 0;
  } catch {
    return 0;
  }
}
