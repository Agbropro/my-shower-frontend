/** Idempotency key lifecycle. The key is generated once per user click,
 *  reused on network/5xx retries, and discarded after 2xx success or a
 *  definitive 4xx (409/422/400/401/403/404) — those are final answers.
 *
 *    click()      → new key
 *    network(err) → keep current key (retry with same key)
 *    http 5xx     → keep current key (retry with same key)
 *    http 4xx     → discard key (definitive: server said no)
 *    http 2xx     → discard key (success consumed the key)
 */

import type { ErrorKind } from "../domain/errors";

/** Generate a new idempotency key. Uses crypto.randomUUID when available,
 *  with a getRandomValues fallback for jsdom / old engines. */
export function makeKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  // Build a UUID-shaped string from the raw bytes.
  const hex = new Array<string>(16);
  for (let i = 0; i < 16; i++) {
    const b = bytes[i] ?? 0;
    hex[i] = b.toString(16).padStart(2, "0");
  }
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}

/** The state of an in-flight action's key lifecycle. */
export interface KeySlot {
  key: string | null;
  inFlight: boolean;
}

/** Initial slot: no key, not in flight. */
export function newKeySlot(): KeySlot {
  return { key: null, inFlight: false };
}

/** On a new user click: generate a fresh key, mark in-flight. */
export function onNewClick(_slot: KeySlot): KeySlot {
  return { key: makeKey(), inFlight: true };
}

/** On a network failure or ambiguous 5xx: keep the current key. */
export function onAmbiguousError(slot: KeySlot): KeySlot {
  return { ...slot, inFlight: true };
}

/** On a definitive 2xx success: key consumed, slot empty. */
export function onSuccess(_slot: KeySlot): KeySlot {
  return { key: null, inFlight: false };
}

/** On a definitive 4xx: server gave a final answer. Key discarded. */
export function onDefinitiveError(_slot: KeySlot): KeySlot {
  return { key: null, inFlight: false };
}

/** Decide whether to keep a key on error, given the error kind. */
export function keepKeyOnKind(kind: ErrorKind): boolean {
  return kind === "ambiguous" || kind === "network";
}
