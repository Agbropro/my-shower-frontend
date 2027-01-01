import { describe, it, expect } from "vitest";
import {
  groupThousands, isZero, isPositive,
  formatCredits, formatSigned, formatMoney, compareDecimals,
} from "../../src/domain/decimal";

describe("groupThousands", () => {
  it("leaves zero untouched", () => {
    expect(groupThousands("0")).toBe("0");
    expect(groupThousands("0.00")).toBe("0.00");
  });

  it("groups the integer part above 999", () => {
    expect(groupThousands("1234")).toBe("1,234");
    expect(groupThousands("15000")).toBe("15,000");
    expect(groupThousands("1234567.89")).toBe("1,234,567.89");
  });

  it("keeps fractional part exact", () => {
    expect(groupThousands("19.00")).toBe("19.00");
    expect(groupThousands("2")).toBe("2");
    expect(groupThousands("0.1")).toBe("0.1");
  });

  it("handles negative values", () => {
    expect(groupThousands("-1234.5")).toBe("-1,234.5");
    expect(groupThousands("-100")).toBe("-100");
  });
});

describe("isZero / isPositive", () => {
  it("treats '0' and '0.00' as zero", () => {
    expect(isZero("0")).toBe(true);
    expect(isZero("0.00")).toBe(true);
    expect(isZero("-0")).toBe(true);
    expect(isZero("0.0")).toBe(true);
  });

  it("rejects non-zero values", () => {
    expect(isZero("0.01")).toBe(false);
    expect(isZero("-0.01")).toBe(false);
    expect(isZero("100")).toBe(false);
  });

  it("positive detection", () => {
    expect(isPositive("0.01")).toBe(true);
    expect(isPositive("100")).toBe(true);
    expect(isPositive("0")).toBe(false);
    expect(isPositive("-1")).toBe(false);
  });
});

describe("formatSigned", () => {
  it("adds + for non-negative", () => {
    expect(formatSigned("5")).toBe("+5");
    expect(formatSigned("0")).toBe("+0");
    expect(formatSigned("2.50")).toBe("+2.50");
  });

  it("keeps - for negative", () => {
    expect(formatSigned("-3")).toBe("-3");
    expect(formatSigned("-2.50")).toBe("-2.50");
  });

  it("groups the value", () => {
    expect(formatSigned("-15000")).toBe("-15,000");
    expect(formatSigned("1000000")).toBe("+1,000,000");
  });
});

describe("formatMoney", () => {
  it("prefixes currency code", () => {
    expect(formatMoney("IDR", "15000")).toBe("IDR 15,000");
    expect(formatMoney("USD", "19.00")).toBe("USD 19.00");
  });
});

describe("compareDecimals", () => {
  it("orders decimal strings", () => {
    expect(compareDecimals("1", "2")).toBe(-1);
    expect(compareDecimals("2", "1")).toBe(1);
    expect(compareDecimals("1.00", "1.0")).toBe(0);
    expect(compareDecimals("-1", "0")).toBe(-1);
  });
});

describe("formatCredits", () => {
  it("passes through exact values", () => {
    expect(formatCredits("0")).toBe("0");
    expect(formatCredits("100.00")).toBe("100.00");
  });
});
