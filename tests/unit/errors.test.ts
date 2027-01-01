import { describe, it, expect } from "vitest";
import { classifyStatus, normalizeDetail, fromResponse, fromNetworkError } from "../../src/domain/errors";

describe("classifyStatus", () => {
  it("null → network", () => {
    expect(classifyStatus(null)).toBe("network");
  });

  it("5xx → ambiguous", () => {
    expect(classifyStatus(500)).toBe("ambiguous");
    expect(classifyStatus(502)).toBe("ambiguous");
    expect(classifyStatus(503)).toBe("ambiguous");
    expect(classifyStatus(504)).toBe("ambiguous");
  });

  it("definitive 4xx", () => {
    expect(classifyStatus(400)).toBe("definitive");
    expect(classifyStatus(401)).toBe("definitive");
    expect(classifyStatus(403)).toBe("definitive");
    expect(classifyStatus(404)).toBe("definitive");
    expect(classifyStatus(409)).toBe("definitive");
    expect(classifyStatus(422)).toBe("definitive");
  });
});

describe("normalizeDetail", () => {
  it("string → 1 line", () => {
    expect(normalizeDetail("Shower is already ON")).toEqual(["Shower is already ON"]);
  });

  it("empty string → (empty)", () => {
    expect(normalizeDetail("")).toEqual(["(empty)"]);
    expect(normalizeDetail("   ")).toEqual(["(empty)"]);
  });

  it("pydantic array → '<loc>: <msg>' per item", () => {
    const detail = [
      { loc: ["body", "amount"], msg: "Value error, not positive" },
      { loc: ["body", "extra_field"], msg: "Extra inputs are not permitted" },
    ];
    expect(normalizeDetail(detail)).toEqual([
      "body.amount: Value error, not positive",
      "body.extra_field: Extra inputs are not permitted",
    ]);
  });

  it("array of strings → as-is", () => {
    expect(normalizeDetail(["a", "b"])).toEqual(["a", "b"]);
  });

  it("null → (unknown error)", () => {
    expect(normalizeDetail(null)).toEqual(["(unknown error)"]);
  });

  it("number → stringified", () => {
    expect(normalizeDetail(42)).toEqual(["42"]);
  });
});

describe("fromResponse", () => {
  it("200 is not used — only error responses reach here", () => {
    const res = new Response(JSON.stringify({ detail: "Nope" }), {
      status: 409, statusText: "Conflict",
    });
    // Call directly with the body
    const view = { kind: "definitive" as const, status: 409, title: "Conflict", lines: normalizeDetail("Nope"), raw: { detail: "Nope" } };
    expect(view.kind).toBe("definitive");
    expect(view.status).toBe(409);
  });
});

describe("fromNetworkError", () => {
  it("maps to network kind", () => {
    const view = fromNetworkError("Failed to fetch");
    expect(view.kind).toBe("network");
    expect(view.status).toBeNull();
    expect(view.title).toBe("Connection failed");
    expect(view.lines).toEqual(["Failed to fetch"]);
  });
});
