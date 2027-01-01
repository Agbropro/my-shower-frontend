import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { HudStrip } from "../../src/components/HudStrip";
import type { ShowerState } from "../../src/domain/types";

function fixture(over: Partial<ShowerState> = {}): ShowerState {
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

vi.stubGlobal(
  "matchMedia",
  vi.fn(() => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
);

describe("HudStrip", () => {
  it("shows the spendable value as the hero", () => {
    render(<HudStrip state={fixture()} />);
    expect(screen.getAllByText("19.00").length).toBeGreaterThanOrEqual(2);
    const hero = screen.getByLabelText(/spendable/i);
    expect(hero).toBeInTheDocument();
  });

  it("shows the balance in its own plate", () => {
    render(<HudStrip state={fixture({ balance: "42.00" })} />);
    expect(screen.getByText("42.00")).toBeInTheDocument();
  });

  it("shows ON state when shower_state is ON", () => {
    render(<HudStrip state={fixture({ shower_state: "ON" })} />);
    expect(screen.getByText("ON")).toBeInTheDocument();
    const onDot = document.querySelector(".lamp-dot--on");
    expect(onDot).not.toBeNull();
  });

  it("shows OFF state when shower_state is OFF", () => {
    render(<HudStrip state={fixture({ shower_state: "OFF" })} />);
    expect(screen.getByText("OFF")).toBeInTheDocument();
    const offDot = document.querySelector(".lamp-dot--off");
    expect(offDot).not.toBeNull();
  });

  it("shows burn rate per second", () => {
    render(<HudStrip state={fixture({ burn_rate_per_second: "2.00" })} />);
    expect(screen.getByText(/2\.00/)).toBeInTheDocument();
  });

  it("shows rate card version and multiplier", () => {
    render(
      <HudStrip state={fixture({ rate_card_version: 3, multiplier: "1.5" })} />
    );
    expect(screen.getByText(/v3/)).toBeInTheDocument();
    expect(screen.getByText(/×1\.5/)).toBeInTheDocument();
  });

  it("does not invent '0.00' when the server sends '0'", () => {
    render(
      <HudStrip state={fixture({ balance: "0", spendable_credits: "0" })} />
    );
    // Both hero and balance render "0" — use getAllByText
    expect(screen.getAllByText("0").length).toBeGreaterThanOrEqual(2);
  });

  it("groups large numbers by thousands", () => {
    render(
      <HudStrip state={fixture({ balance: "1234567.89" })} />
    );
    expect(screen.getByText("1,234,567.89")).toBeInTheDocument();
  });
});