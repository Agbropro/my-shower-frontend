import { describe, it, expect } from "vitest";
import { parseIso, formatLocalTime, formatLocalHM, secondsSince, relativeAgeMs } from "../../src/domain/time";

describe("parseIso", () => {
  it("parses Z-suffixed timestamps", () => {
    const t = parseIso("2026-01-01T00:00:00Z");
    expect(t).toBe(Date.UTC(2026, 0, 1, 0, 0, 0));
  });

  it("parses +00:00 timestamps", () => {
    const t = parseIso("2026-01-01T00:00:00+00:00");
    expect(t).toBe(Date.UTC(2026, 0, 1, 0, 0, 0));
  });

  it("parses fractional seconds", () => {
    const t = parseIso("2026-01-01T00:00:01.500Z");
    expect(t).toBe(Date.UTC(2026, 0, 1, 0, 0, 1) + 500);
  });

  it("returns null on bad input", () => {
    expect(parseIso("not-a-date")).toBeNull();
    expect(parseIso("")).toBeNull();
  });
});

describe("secondsSince", () => {
  it("floors at zero", () => {
    expect(secondsSince(1000, 500)).toBe(0);
  });

  it("counts whole seconds", () => {
    expect(secondsSince(1000, 3500)).toBe(2);
    expect(secondsSince(0, 2000)).toBe(2);
  });
});

describe("relativeAgeMs", () => {
  const now = 100_000;
  it("formats seconds < 60", () => {
    expect(relativeAgeMs(now - 42_000, now)).toBe("42s");
  });

  it("formats minutes", () => {
    expect(relativeAgeMs(now - 120_000, now)).toBe("2m");
  });

  it("formats hours + minutes", () => {
    expect(relativeAgeMs(now - (3600_000 + 720_000), now)).toBe("1h 12m");
  });

  it("formats hours only when remainder is 0", () => {
    expect(relativeAgeMs(now - 7_200_000, now)).toBe("2h");
  });
});

describe("formatLocalTime", () => {
  it("formats as HH:MM:SS", () => {
    expect(formatLocalTime(0)).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });
});

describe("formatLocalHM", () => {
  it("formats as HH:MM", () => {
    expect(formatLocalHM(0)).toMatch(/^\d{2}:\d{2}$/);
  });
});
