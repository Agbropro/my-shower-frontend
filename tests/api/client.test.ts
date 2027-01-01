import { describe, it, expect, vi, afterEach } from "vitest";
import {
  topUp, faucetClaim, showerStart, showerStop, fetchState, fetchLedger,
} from "../../src/api/client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText: String(status),
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("topUp", () => {
  it("posts exactly { amount, idempotency_key } — nothing else", async () => {
    const spy = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      jsonResponse({ credits_granted: "100.00" })
    );
    vi.stubGlobal("fetch", spy);

    const result = await topUp("15000", "key-abc");
    expect(result.ok).toBe(true);
    expect((result.data as { credits_granted: string }).credits_granted).toBe("100.00");

    expect(spy).toHaveBeenCalledTimes(1);
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/topup");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string);
    expect(Object.keys(body).sort()).toEqual(["amount", "idempotency_key"]);
    expect(body.amount).toBe("15000");
    expect(body.idempotency_key).toBe("key-abc");
  });

  it("409 → definitive error", async () => {
    const spy = vi.fn(async () =>
      jsonResponse({ detail: "InsufficientCredits: not enough spendable credits" }, 409)
    );
    vi.stubGlobal("fetch", spy);

    const result = await topUp("15000", "key-abc");
    expect(result.ok).toBe(false);
    expect(result.kind).toBe("definitive");
    expect(result.error?.kind).toBe("definitive");
    expect(result.error?.status).toBe(409);
    expect(result.error?.lines).toEqual(["InsufficientCredits: not enough spendable credits"]);
    const body = JSON.parse((spy.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(Object.keys(body)).toEqual(["amount", "idempotency_key"]);
  });

  it("422 with pydantic array → readable lines", async () => {
    const detail = [
      { loc: ["body", "amount"], msg: "Value error, must be positive" },
    ];
    const spy = vi.fn(async () => jsonResponse({ detail }, 422));
    vi.stubGlobal("fetch", spy);

    const result = await topUp("-1", "key-abc");
    expect(result.ok).toBe(false);
    expect(result.kind).toBe("definitive");
    expect(result.error?.lines).toEqual(["body.amount: Value error, must be positive"]);
  });

  it("500 → ambiguous error (keep key for retry)", async () => {
    const spy = vi.fn(async () => jsonResponse({ detail: "Internal server error" }, 500));
    vi.stubGlobal("fetch", spy);

    const result = await topUp("15000", "key-abc");
    expect(result.ok).toBe(false);
    expect(result.kind).toBe("ambiguous");
  });

  it("network failure → network kind", async () => {
    const spy = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", spy);

    const result = await topUp("15000", "key-abc");
    expect(result.ok).toBe(false);
    expect(result.kind).toBe("network");
    expect(result.error?.status).toBeNull();
    expect(result.error?.title).toBe("Connection failed");
  });
});

describe("faucetClaim", () => {
  it("posts exactly { idempotency_key } only", async () => {
    const spy = vi.fn(async () => jsonResponse({ credits_granted: "5" }));
    vi.stubGlobal("fetch", spy);

    await faucetClaim("key-1");
    const [, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(Object.keys(body)).toEqual(["idempotency_key"]);
    expect(body.idempotency_key).toBe("key-1");
  });
});

describe("showerStart / showerStop", () => {
  it("start: POST with NO body", async () => {
    const spy = vi.fn(async () => jsonResponse({ status: "started" }));
    vi.stubGlobal("fetch", spy);

    const result = await showerStart();
    expect(result.ok).toBe(true);
    expect((result.data as { status: string }).status).toBe("started");

    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/shower/start");
    expect(init.method).toBe("POST");
    expect(init.body).toBeUndefined();
  });

  it("start: 409 already ON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({ detail: "Shower is already ON" }, 409)
    ));
    const result = await showerStart();
    expect(result.ok).toBe(false);
    expect(result.kind).toBe("definitive");
    expect(result.error?.lines).toEqual(["Shower is already ON"]);
  });

  it("stop: POST with NO body", async () => {
    const spy = vi.fn(async () => jsonResponse({ status: "stopped" }));
    vi.stubGlobal("fetch", spy);

    await showerStop();
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/shower/stop");
    expect(init.method).toBe("POST");
    expect(init.body).toBeUndefined();
  });

  it("stop: 409 already OFF", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({ detail: "Shower is already OFF" }, 409)
    ));
    const result = await showerStop();
    expect(result.kind).toBe("definitive");
    expect(result.error?.lines).toEqual(["Shower is already OFF"]);
  });
});

describe("fetchState", () => {
  const fixture = {
    balance: "19.00",
    spendable_credits: "19.00",
    shower_state: "OFF",
    currency: "IDR",
    price_per_credit: "150",
    multiplier: "1",
    rate_card_version: 1,
    burn_rate_per_second: "2.00",
    grants: [],
    as_of: "2026-01-01T00:00:00Z",
  };

  it("parses a 200 snapshot", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(fixture)));
    const result = await fetchState();
    expect(result.ok).toBe(true);
    expect(result.state?.balance).toBe("19.00");
    expect(result.state).not.toHaveProperty("money");
  });

  it("supports AbortSignal", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      if (init?.signal?.aborted) throw new DOMException("aborted", "AbortError");
      return jsonResponse(fixture);
    }));
    const ac = new AbortController();
    ac.abort();
    const result = await fetchState(ac.signal);
    expect(result.ok).toBe(false);
    expect(result.error?.kind).toBe("network");
  });

  it("500 → error with status", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ detail: "boom" }, 500)));
    const result = await fetchState();
    expect(result.ok).toBe(false);
    expect(result.error?.status).toBe(500);
  });
});

describe("fetchLedger", () => {
  it("returns entries in server order", async () => {
    const entries = [
      { id: "1", credit_delta: "10.00", entry_type: "GRANT" },
      { id: "2", credit_delta: "-2.00", entry_type: "CONSUME" },
    ];
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(entries)));
    const result = await fetchLedger();
    expect(result.ok).toBe(true);
    expect(result.entries?.[0]?.id).toBe("1");
    expect(result.entries?.[1]?.id).toBe("2");
  });
});

describe("key fallback", () => {
  it("uses getRandomValues when crypto.randomUUID is missing", async () => {
    const realRandomUUID = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const { makeKey } = await import("../../src/api/client");
    const key = makeKey();
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    Object.defineProperty(crypto, "randomUUID", {
      value: realRandomUUID,
      configurable: true,
      writable: true,
    });
  });
});