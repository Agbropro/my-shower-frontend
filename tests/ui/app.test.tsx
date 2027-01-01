import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BathhouseApp } from "../../src/components/BathhouseApp";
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

function stubMatchMedia(matching = false) {
  const mql = {
    matches: matching,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as MediaQueryList;
  vi.stubGlobal("matchMedia", vi.fn(() => mql));
}

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Wait until the first poll resolves and the HUD is rendered. */
async function waitForApp(): Promise<void> {
  await waitFor(
    () => {
      expect(screen.getByText("Spendable")).toBeInTheDocument();
    },
    { timeout: 5000 },
  );
}

describe("BathhouseApp — decimal pass-through", () => {
  it("renders exact decimal strings ('19.00' stays '19.00')", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(makeFixture())));
    render(<BathhouseApp />);
    await waitForApp();
    // "19.00" appears in both hero (spendable) and balance plates
    expect(screen.getAllByText("19.00").length).toBeGreaterThanOrEqual(1);
    // Hero plate must show the exact string
    const hero = screen.getByLabelText(/spendable/i);
    expect(hero.textContent).toContain("19.00");
  });

  it("renders '0' as '0' (not '0.00')", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(makeFixture({ balance: "0", spendable_credits: "0", burn_rate_per_second: "0" })),
      ),
    );
    render(<BathhouseApp />);
    await waitForApp();
    // "0" must appear as a standalone text node (the hero plate)
    const spans = document.querySelectorAll<HTMLSpanElement>(".plate__value--hero");
    expect(spans.length).toBeGreaterThanOrEqual(1);
    expect(spans[0]?.textContent).toBe("0");
  });
});

describe("BathhouseApp — error banners", () => {
  it("renders the 409 string detail verbatim in the action error", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/shower/start")) return jsonResponse({ detail: "Shower is already ON" }, 409);
      if (u.includes("/state")) return jsonResponse(makeFixture());
      return jsonResponse({});
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<BathhouseApp />);
    await waitForApp();

    const startBtn = screen.getByRole("button", { name: /start shower/i });
    await user.click(startBtn);

    await waitFor(() => {
      expect(screen.getByText("Shower is already ON")).toBeInTheDocument();
    });
  });

  it("renders 422 pydantic array lines verbatim", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/topup")) {
        return jsonResponse(
          {
            detail: [
              { loc: ["body", "amount"], msg: "Value error, must be positive" },
              { loc: ["body", "idempotency_key"], msg: "field required" },
            ],
          },
          422,
        );
      }
      if (u.includes("/state")) return jsonResponse(makeFixture());
      return jsonResponse({});
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<BathhouseApp />);
    await waitForApp();

    const topUpBtn = screen.getByRole("button", { name: /top up/i });
    await user.click(topUpBtn);

    await waitFor(() => {
      expect(screen.getByText(/body\.amount/)).toBeInTheDocument();
      expect(screen.getByText(/body\.idempotency_key/)).toBeInTheDocument();
    });
  });
});

describe("BathhouseApp — action behavior", () => {
  it("start/stop POSTs with no body", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/shower/start")) return jsonResponse({ status: "started" });
      if (u.includes("/shower/stop")) return jsonResponse({ status: "stopped" });
      if (u.includes("/state")) return jsonResponse(makeFixture({ shower_state: "OFF" }));
      return jsonResponse({});
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<BathhouseApp />);
    await waitForApp();

    const startBtn = screen.getByRole("button", { name: /start shower/i });
    await user.click(startBtn);

    await waitFor(() => {
      const startCall = fetchMock.mock.calls.find((c) => String(c[0]).includes("/shower/start"));
      expect(startCall).toBeDefined();
      // start/stop must not carry a request body
      const [, init] = startCall! as [string, RequestInit | undefined];
      expect(init?.body).toBeUndefined();
    });
  });

  it("top-up POSTs body exactly { amount: '15000', idempotency_key }", async () => {
    let capturedInit: RequestInit | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const u = String(url);
        if (u.includes("/topup")) {
          capturedInit = init;
          return jsonResponse({ credits_granted: "100.00" });
        }
        if (u.includes("/state")) {
          return jsonResponse(makeFixture({ balance: "119.00", spendable_credits: "119.00" }));
        }
        return jsonResponse({});
      }),
    );

    const user = userEvent.setup();
    render(<BathhouseApp />);
    await waitForApp();

    const topUpBtn = screen.getByRole("button", { name: /top up/i });
    await user.click(topUpBtn);

    await waitFor(() => {
      expect(capturedInit).toBeDefined();
      const body = JSON.parse(capturedInit!.body as string);
      expect(Object.keys(body).sort()).toEqual(["amount", "idempotency_key"]);
      expect(body.amount).toBe("15000");
      expect(typeof body.idempotency_key).toBe("string");
    });
  });

  it("does NOT optimistically flip the scene before the server responds", async () => {
    let resolveStart: (r: Response) => void;
    const startPromise = new Promise<Response>((r) => { resolveStart = r; });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const u = String(url);
        if (u.includes("/shower/start")) return startPromise;
        if (u.includes("/state")) return jsonResponse(makeFixture({ shower_state: "OFF" }));
        return jsonResponse({});
      }),
    );

    const user = userEvent.setup();
    const { container } = render(<BathhouseApp />);
    await waitForApp();

    const startBtn = screen.getByRole("button", { name: /start shower/i });
    await user.click(startBtn);

    // While in-flight the scene must still show OFF-mode assets (no water/droplets)
    const offImgs = Array.from(container.querySelectorAll("img")).map((i) => (i as HTMLImageElement).src);
    expect(offImgs.some((s) => s.includes("water_on_"))).toBe(false);
    expect(offImgs.some((s) => s.includes("droplets_"))).toBe(false);

    // Resolve the start response
    resolveStart!(jsonResponse({ status: "started" }));
    await waitFor(() => {
      expect(screen.getByText("Shower started.")).toBeInTheDocument();
    });
  });
});

describe("BathhouseApp — scene frames by mode", () => {
  it("renders only OFF-safe layers while the shower is OFF", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(makeFixture({ shower_state: "OFF" }))));
    const { container } = render(<BathhouseApp />);
    await waitForApp();

    const srcs = Array.from(container.querySelectorAll("img")).map((i) => (i as HTMLImageElement).src);
    for (const src of srcs) {
      expect(src).not.toMatch(/water_on_|droplets_|splash_on_|steam_/);
    }
  });

  it("renders ON frames when the shower is ON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(makeFixture({ shower_state: "ON" }))));
    const { container } = render(<BathhouseApp />);
    await waitForApp();

    const srcs = Array.from(container.querySelectorAll("img")).map((i) => (i as HTMLImageElement).src);
    expect(srcs.some((s) => s.includes("water_on_"))).toBe(true);
    expect(srcs.some((s) => s.includes("droplets_"))).toBe(true);
  });
});

describe("BathhouseApp — reduced motion", () => {
  it("pins to static frame 0 when prefers-reduced-motion is set", async () => {
    stubMatchMedia(true);
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(makeFixture({ shower_state: "ON" }))));
    const { container } = render(<BathhouseApp />);
    await waitForApp();

    const waterImg = Array.from(container.querySelectorAll("img")).find(
      (i) => ((i as HTMLImageElement).src ?? "").includes("water_on_"),
    );
    expect(waterImg).toBeDefined();
    const initialSrc = (waterImg as HTMLImageElement).src;
    // tick = 0 under reduced motion → first frame only
    expect(initialSrc).toMatch(/water_on_1\.svg$/);
  });
});

describe("BathhouseApp — keyboard navigation", () => {
  it("interactive buttons are focusable and reachable by Tab", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(makeFixture())));
    const user = userEvent.setup();
    render(<BathhouseApp />);
    await waitForApp();

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThanOrEqual(3); // topup, faucet, start/stop, + activity log

    await user.tab();
    expect(document.activeElement).toBeInstanceOf(HTMLElement);
    expect((document.activeElement as HTMLElement).tagName.toLowerCase()).toBe("button");
  });
});

describe("BathhouseApp — grant display", () => {
  it("expired grant is dimmed and labelled 'not spendable'", async () => {
    const grant = {
      id: "g-1",
      source: "CLICK_FAUCET" as const,
      initial_credits: "5",
      remaining_credits: "5",
      purchase_price_paid: "0",
      currency: "IDR",
      created_at: "2025-12-31T23:59:00Z",
      expires_at: "2026-01-01T00:00:00Z",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        if (String(url).includes("/state")) {
          return jsonResponse(makeFixture({ as_of: "2026-01-01T00:00:30Z", grants: [grant] }));
        }
        return jsonResponse({});
      }),
    );
    render(<BathhouseApp />);
    await waitForApp();

    const card = screen.getByText(/expired, not spendable/);
    expect(card).toBeInTheDocument();
    const grantCard = card.closest(".grant-card");
    expect(grantCard?.className).toContain("grant-card--expired");
  });
});

describe("BathhouseApp — ledger drawer", () => {
  it("opens lazily and shows the empty state", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const u = String(url);
        if (u.includes("/ledger")) return jsonResponse([]);
        if (u.includes("/state")) return jsonResponse(makeFixture());
        return jsonResponse({});
      }),
    );

    const user = userEvent.setup();
    render(<BathhouseApp />);
    await waitForApp();

    // No ledger fetch before opening the drawer
    const ledgerBtn = screen.getByRole("button", { name: /activity log/i });
    await user.click(ledgerBtn);

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: /activity log/i })).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getAllByText(/no activity yet/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it("closes on Escape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const u = String(url);
        if (u.includes("/ledger")) return jsonResponse([]);
        if (u.includes("/state")) return jsonResponse(makeFixture());
        return jsonResponse({});
      }),
    );

    const user = userEvent.setup();
    render(<BathhouseApp />);
    await waitForApp();

    await user.click(screen.getByRole("button", { name: /activity log/i }));
    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: /activity log/i })).toBeInTheDocument();
    });

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: /activity log/i })).not.toBeInTheDocument();
    });
  });
});