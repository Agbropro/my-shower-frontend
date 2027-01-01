import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useShowerState } from "../../src/state/useShowerState";
import type { ShowerState } from "../../src/domain/types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText: String(status),
    headers: { "content-type": "application/json" },
  });
}

function makeFixture(over: Partial<ShowerState> = {}): ShowerState {
  return {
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
    ...over,
  };
}

beforeEach(() => {
  // Fake only interval (the polling loop). Leave setTimeout/real async untouched
  // so microtask / promise chains can complete normally.
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Flush microtasks (fetch promise + React state updates) via real timers. */
async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 1));
  });
}

/** Advance the fake interval by `ms`, then let the triggered poll settle. */
async function tick(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
  await settle();
}

describe("useShowerState", () => {
  it("starts in connecting and becomes online after first poll", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(makeFixture())));
    const { result, unmount } = renderHook(() => useShowerState());
    expect(result.current.state.phase).toBe("connecting");
    await settle();
    expect(result.current.state.phase).toBe("online");
    expect((result.current.state as { value: ShowerState }).value.balance).toBe("19.00");
    expect(result.current.asOf).toBe("2026-01-01T00:00:00Z");
    expect(result.current.pending).toBe(false);
    unmount();
  });

  it("polls on a ~1s cadence (interval fires every second)", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(makeFixture()));
    vi.stubGlobal("fetch", fetchMock);
    const { result, unmount } = renderHook(() => useShowerState());
    await settle(); // initial poll (fires on mount)
    expect(result.current.state.phase).toBe("online");
    fetchMock.mockClear();

    // Two 1-second interval ticks → exactly two more polls
    await tick(1000);
    expect(fetchMock.mock.calls.length).toBe(1);
    await tick(1000);
    expect(fetchMock.mock.calls.length).toBe(2);
    unmount();
  });

  it("keeps last-good data when polls 500 (no zero replacement)", async () => {
    let shouldFail = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        if (shouldFail) return jsonResponse({ detail: "boom" }, 500);
        return jsonResponse(makeFixture());
      }),
    );
    const { result, unmount } = renderHook(() => useShowerState());
    await settle();
    expect(result.current.state.phase).toBe("online");
    const goodBalance = (result.current.state as { value: ShowerState }).value.balance;
    expect(goodBalance).toBe("19.00");

    shouldFail = true;
    await tick(1000);
    expect(result.current.state.phase).toBe("offline");
    expect((result.current.state as { value: ShowerState }).value.balance).toBe(goodBalance);
    unmount();
  });

  it("recovers to online when a later poll succeeds", async () => {
    let shouldFail = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        if (shouldFail) return jsonResponse({ detail: "boom" }, 500);
        return jsonResponse(makeFixture());
      }),
    );
    const { result, unmount } = renderHook(() => useShowerState());
    await settle();
    expect(result.current.state.phase).toBe("connecting");

    shouldFail = false;
    await tick(1000);
    expect(result.current.state.phase).toBe("online");
    expect((result.current.state as { value: ShowerState }).value.balance).toBe("19.00");
    unmount();
  });

  it("refresh() triggers an immediate poll outside the interval", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(makeFixture()));
    vi.stubGlobal("fetch", fetchMock);
    const { result, unmount } = renderHook(() => useShowerState());
    await settle(); // initial poll
    fetchMock.mockClear();

    // Explicit refresh → immediate poll without advancing the interval
    act(() => {
      result.current.refresh();
    });
    await settle();
    expect(fetchMock.mock.calls.length).toBe(1);
    unmount();
  });

  it("pauses polling while the document is hidden", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(makeFixture()));
    vi.stubGlobal("fetch", fetchMock);
    const { result, unmount } = renderHook(() => useShowerState());
    await settle();
    expect(result.current.state.phase).toBe("online");
    fetchMock.mockClear();

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    await tick(3000);
    expect(fetchMock.mock.calls.length).toBe(0);

    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    await tick(1000);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
    unmount();
  });

  it("never renders zero balance before the first success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ detail: "boom" }, 500)));
    const { result, unmount } = renderHook(() => useShowerState());
    await settle();
    expect(result.current.state.phase).toBe("connecting");
    unmount();
  });
});