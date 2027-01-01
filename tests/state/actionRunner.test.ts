import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useActionRunner } from "../../src/state/actionRunner";
import type { ApiErrorView, ErrorKind } from "../../src/domain/errors";

type R = { ok: boolean; data: unknown; error: ApiErrorView | null; kind: ErrorKind };

function err(status: number, lines: string[], kind: ErrorKind): R {
  return {
    ok: false, data: null, kind,
    error: { kind, status, title: `Status ${status}`, lines, raw: { detail: lines[0] ?? "" } },
  };
}

function ok_(data: unknown): R {
  return { ok: true, data, error: null, kind: "definitive" };
}

/** Let the in-flight promise settle and React flush state. */
async function release(resolveIt: (v: R) => void, value: R): Promise<void> {
  await act(async () => {
    resolveIt(value);
    for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useActionRunner", () => {
  it("dedupes in-flight clicks: 2 clicks → 1 request", async () => {
    const keys: string[] = [];
    let resolveIt: (v: R) => void;
    const pending = new Promise<R>((resolve) => { resolveIt = resolve; });

    const { result } = renderHook(() => useActionRunner(() => {}));

    let firstKey = "";
    let secondKey = "";
    act(() => {
      result.current.run((k) => { keys.push(k); firstKey = k; return pending; });
      result.current.run((k) => { keys.push(k); secondKey = k; return pending; });
    });

    expect(keys.length).toBe(1);
    expect(result.current.inFlight).toBe(true);

    await release(resolveIt!, ok_({ credits_granted: "5" }));
    expect(result.current.inFlight).toBe(false);
  });

  it("5xx (ambiguous) keeps the key; retry reuses the SAME key", async () => {
    const seen: string[] = [];
    const { result } = renderHook(() => useActionRunner(() => {}));

    act(() => {
      result.current.run((key) => { seen.push(key); return Promise.resolve(err(500, ["boom"], "ambiguous")); });
    });
    // Settle: promise resolves; React processes the state updates.
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    const firstKey = seen[0];
    expect(firstKey).toBeDefined();
    expect(result.current.error?.kind).toBe("ambiguous");
    expect(result.current.inFlight).toBe(false);

    act(() => { result.current.retry(); });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    expect(seen.length).toBe(2);
    expect(seen[1]).toBe(firstKey);
  });

  it("next intentional click generates a NEW key after a 4xx", async () => {
    const seen: string[] = [];
    const { result } = renderHook(() => useActionRunner(() => {}));

    act(() => {
      result.current.run((key) => { seen.push(key); return Promise.resolve(err(409, ["Shower is already ON"], "definitive")); });
    });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    const firstKey = seen[0];
    expect(result.current.error?.status).toBe(409);

    act(() => { result.current.dismiss(); });

    act(() => {
      result.current.run((key) => { seen.push(key); return Promise.resolve(ok_({ credits_granted: "5" })); });
    });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    expect(seen.length).toBe(2);
    expect(seen[1]).not.toBe(firstKey);
  });

  it("4xx definitive → key discarded, refresh called, error surfaced", async () => {
    const refresh = vi.fn();
    const { result } = renderHook(() => useActionRunner(refresh));

    act(() => {
      result.current.run((key) => Promise.resolve(err(409, ["Shower is already ON"], "definitive")));
    });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    expect(result.current.error?.status).toBe(409);
    expect(result.current.error?.lines).toEqual(["Shower is already ON"]);
    expect(result.current.success).toBeNull();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(result.current.inFlight).toBe(false);
  });

  it("success → ActionResult carries credits_granted as confirmation only", async () => {
    const refresh = vi.fn();
    const { result } = renderHook(() => useActionRunner(refresh));

    act(() => {
      result.current.run((key) => Promise.resolve(ok_({ credits_granted: "100.00" })));
    });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    expect(result.current.success?.message).toContain("100.00");
    const succ = result.current.success as { ok: true; message: string; grantedCredits?: string } | null;
    expect(succ?.grantedCredits).toBe("100.00");
    expect(result.current.error).toBeNull();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("start/stop success messages come from the status field", async () => {
    const { result } = renderHook(() => useActionRunner(() => {}));

    act(() => { result.current.run((key) => Promise.resolve(ok_({ status: "started" }))); });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });
    expect(result.current.success?.message).toBe("Shower started.");

    act(() => { result.current.dismiss(); });
    act(() => { result.current.run((key) => Promise.resolve(ok_({ status: "stopped" }))); });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });
    expect(result.current.success?.message).toBe("Shower stopped.");
  });

  it("no optimistic state is exposed while in-flight", async () => {
    const { result } = renderHook(() => useActionRunner(() => {}));

    let resolveIt: (v: R) => void;
    const pending = new Promise<R>((resolve) => { resolveIt = resolve; });

    act(() => { result.current.run(() => pending); });

    expect(result.current.inFlight).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.success).toBeNull();

    await release(resolveIt!, ok_({ status: "started" }));
    expect(result.current.inFlight).toBe(false);
    expect(result.current.success?.ok).toBe(true);
  });

  it("network failure keeps the key (retryable)", async () => {
    const seen: string[] = [];
    const { result } = renderHook(() => useActionRunner(() => {}));

    act(() => {
      result.current.run((key) => { seen.push(key); return Promise.resolve(err(0, ["Failed to fetch"], "network")); });
    });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    expect(result.current.error?.kind).toBe("network");
    expect(result.current.inFlight).toBe(false);

    act(() => { result.current.retry(); });
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 5));
    });

    expect(seen.length).toBe(2);
    expect(seen[1]).toBe(seen[0]);
  });
});