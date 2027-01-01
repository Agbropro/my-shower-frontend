import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  makeKey, newKeySlot, onNewClick, onAmbiguousError,
  onSuccess, onDefinitiveError, keepKeyOnKind,
} from "../../src/use-cases/idempotency";

describe("makeKey", () => {
  it("generates a UUID when crypto.randomUUID is available", () => {
    const key = makeKey();
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it("generates distinct keys", () => {
    const a = makeKey();
    const b = makeKey();
    expect(a).not.toBe(b);
  });

  it("falls back to getRandomValues when randomUUID is missing", () => {
    const realRandomUUID = crypto.randomUUID;
    const realGetRandomValues = crypto.getRandomValues;
    Object.defineProperty(crypto, "randomUUID", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const key = makeKey();
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    Object.defineProperty(crypto, "randomUUID", {
      value: realRandomUUID,
      configurable: true,
      writable: true,
    });
  });
});

describe("key machine transitions", () => {
  const initial = newKeySlot();

  it("initial slot is empty", () => {
    expect(initial.key).toBeNull();
    expect(initial.inFlight).toBe(false);
  });

  it("new click → new key, in-flight", () => {
    const next = onNewClick(initial);
    expect(next.key).not.toBeNull();
    expect(next.inFlight).toBe(true);
  });

  it("ambiguous error keeps the key", () => {
    const withKey = onNewClick(initial);
    const after = onAmbiguousError(withKey);
    expect(after.key).toBe(withKey.key);
    expect(after.inFlight).toBe(true);
  });

  it("success discards the key", () => {
    const withKey = onNewClick(initial);
    const after = onSuccess(withKey);
    expect(after.key).toBeNull();
    expect(after.inFlight).toBe(false);
  });

  it("definitive 4xx discards the key", () => {
    const withKey = onNewClick(initial);
    const after = onDefinitiveError(withKey);
    expect(after.key).toBeNull();
    expect(after.inFlight).toBe(false);
  });
});

describe("keepKeyOnKind", () => {
  it("keeps on ambiguous and network", () => {
    expect(keepKeyOnKind("ambiguous")).toBe(true);
    expect(keepKeyOnKind("network")).toBe(true);
  });

  it("discards on definitive", () => {
    expect(keepKeyOnKind("definitive")).toBe(false);
  });
});
