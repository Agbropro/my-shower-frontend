import { describe, it, expect } from "vitest";
import { isStale, STALE_MS } from "../../src/use-cases/staleness";

describe("isStale", () => {
  const now = 100_000;

  it("fresh snapshot is not stale", () => {
    expect(isStale(now - 100, now)).toBe(false);
    expect(isStale(now, now)).toBe(false);
  });

  it("boundary: exactly STALE_MS is NOT stale (strict >)", () => {
    expect(isStale(now - STALE_MS, now)).toBe(false);
  });

  it("stale: one ms over STALE_MS", () => {
    expect(isStale(now - (STALE_MS + 1), now)).toBe(true);
  });

  it("far stale", () => {
    expect(isStale(now - 60_000, now)).toBe(true);
  });

  it("custom threshold: just over is stale", () => {
    // now - snapshotAt = 5000; threshold = 4999 → stale
    expect(isStale(now - 5_000, now, 4_999)).toBe(true);
    // now - snapshotAt = 1000; threshold = 5000 → fresh
    expect(isStale(now - 1_000, now, 5_000)).toBe(false);
  });

  it("STALE_MS defaults to 3000", () => {
    expect(STALE_MS).toBe(3000);
  });
});
