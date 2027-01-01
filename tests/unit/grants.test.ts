import { describe, it, expect } from "vitest";
import { isGrantExpired, isGrantSpent, formatGrantExpiry, isGrantActive } from "../../src/use-cases/grants";
import type { Grant } from "../../src/domain/types";

function grant(over: Partial<Grant>): Grant {
  return {
    id: "g-1",
    source: "CLICK_FAUCET",
    initial_credits: "5",
    remaining_credits: "5",
    purchase_price_paid: "0",
    currency: "IDR",
    created_at: "2026-01-01T00:00:00Z",
    expires_at: "2026-01-01T00:01:00Z",
    ...over,
  };
}

const NOW = Date.parse("2026-01-01T00:00:30Z"); // 30s in

describe("isGrantExpired", () => {
  it("expires_at null → never expires", () => {
    expect(isGrantExpired(grant({ expires_at: null }), NOW)).toBe(false);
  });

  it("expires_at in the future → not expired", () => {
    expect(isGrantExpired(grant({}), NOW)).toBe(false);
  });

  it("expires_at in the past → expired", () => {
    const g = grant({ expires_at: "2026-01-01T00:00:10Z" });
    expect(isGrantExpired(g, NOW)).toBe(true);
  });

  it("expires_at at now → expired (>=)", () => {
    const g = grant({ expires_at: new Date(NOW).toISOString() });
    expect(isGrantExpired(g, NOW)).toBe(true);
  });
});

describe("isGrantSpent", () => {
  it("zero remaining → spent", () => {
    expect(isGrantSpent(grant({ remaining_credits: "0" }))).toBe(true);
    expect(isGrantSpent(grant({ remaining_credits: "0.00" }))).toBe(true);
  });

  it("positive remaining → not spent", () => {
    expect(isGrantSpent(grant({ remaining_credits: "5" }))).toBe(false);
  });
});

describe("formatGrantExpiry", () => {
  it("never for null expiry", () => {
    expect(formatGrantExpiry(grant({ expires_at: null }), NOW)).toBe("never");
  });

  it("expired if past", () => {
    expect(formatGrantExpiry(grant({ expires_at: "2026-01-01T00:00:10Z" }), NOW)).toBe("expired");
  });

  it("seconds countdown for <60s", () => {
    // expires at 00:01:00, now 00:00:30 → 30s left
    expect(formatGrantExpiry(grant({}), NOW)).toBe("30s");
  });

  it("min:sec countdown for >=60s", () => {
    const g = grant({ expires_at: "2026-01-01T00:02:25Z" }); // 115s
    expect(formatGrantExpiry(g, NOW)).toBe("1m 55s");
  });
});

describe("isGrantActive", () => {
  it("active when unexpired and has remaining", () => {
    expect(isGrantActive(grant({}), NOW)).toBe(true);
  });

  it("inactive when expired", () => {
    const g = grant({ expires_at: "2026-01-01T00:00:10Z" });
    expect(isGrantActive(g, NOW)).toBe(false);
  });

  it("inactive when spent", () => {
    const g = grant({ remaining_credits: "0" });
    expect(isGrantActive(g, NOW)).toBe(false);
  });
});
