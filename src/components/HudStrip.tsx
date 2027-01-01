/** The HUD: a row of stat plates. The spendable plate is the hero (largest,
 *  with a live "time left" estimate). Everything else is supporting stat:
 *  balance, state, effective burn, base rate, rate card, last-updated.
 *
 *  All values render from the server snapshot — no local computation. The
 *  "time left" is a derived *display estimate* (spendable ÷ burn, big.js),
 *  never a value that round-trips through the API.
 *
 *  The spendable plate carries aria-label "Spendable: <value>" and the
 *  class plate__value--hero so it stays addressable by the hero query.
 *  Sentence-case labels (no tracked caps), tabular figures.
 */
import { useState, useEffect } from "react";
import type { ShowerState } from "../domain/types";
import { COPY } from "./copy";
import { fmtSpendable, fmtBurn, fmtBaseRate, fmtTimeLeft } from "../lib/format";

interface HudStripProps {
  state: ShowerState;
}

export function HudStrip({ state }: HudStripProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const isOn = state.shower_state === "ON";
  const baseRate = state.base_consumption_rate;
  const spendable = fmtSpendable(state.spendable_credits);
  const stateValueClass = isOn ? "is-on" : "is-off";
  const lampClass = isOn ? "lamp-dot--on" : "lamp-dot--off";
  const timeLeft = fmtTimeLeft(state.spendable_credits, state.burn_rate_per_second);
  const burnText = fmtBurn(state.burn_rate_per_second);

  const updatedClock = (() => {
    const at = Date.parse(state.as_of);
    if (Number.isNaN(at)) return "—";
    const d = new Date(at);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  })();
  // `now` is read each second so the clock + "time left" estimate stay live.
  void now;

  return (
    <div className="hud" role="status" aria-live="off">
      <div
        className="plate plate--hero"
        aria-label={`${COPY.spendable}: ${spendable}`}
      >
        <span className="plate__label">{COPY.spendable}</span>
        <span className="plate__value plate__value--hero">{spendable}</span>
        {isOn && (
          <span className="plate__sub">≈ {timeLeft}</span>
        )}
      </div>
      <div className="plate" aria-label={`${COPY.balance}: ${spendable}`}>
        <span className="plate__label">{COPY.balance}</span>
        <span className="plate__value">{fmtSpendable(state.balance)}</span>
      </div>
      <div className="plate" aria-label={`${COPY.state}: ${isOn ? COPY.on : COPY.off}`}>
        <span className="plate__label">{COPY.state}</span>
        <span className={"plate__value " + stateValueClass}>
          <span className={"lamp-dot " + lampClass} aria-hidden="true" />
          {isOn ? COPY.on : COPY.off}
        </span>
      </div>
      <div className="plate" aria-label={`${COPY.burn}: ${fmtBurn(state.burn_rate_per_second)} per second`}>
        <span className="plate__label">{COPY.burn}/s</span>
        <span className="plate__value">{fmtBurn(state.burn_rate_per_second)}</span>
      </div>
      {baseRate !== undefined && (
        <div className="plate" aria-label={`${COPY.baseRate}: ${fmtBaseRate(baseRate)} per second`}>
          <span className="plate__label">{COPY.baseRate}/s</span>
          <span className="plate__value">{fmtBaseRate(baseRate)}</span>
        </div>
      )}
      <div className="plate" aria-label={`${COPY.rateCard}: version ${state.rate_card_version}, multiplier ${state.multiplier}`}>
        <span className="plate__label">{COPY.rateCard}</span>
        <span className="plate__value">
          <span className="plate__value-part">v{state.rate_card_version}</span>
          <span className="plate__value-part">×{state.multiplier}</span>
        </span>
      </div>
      <div className="plate plate--meta">
        <span className="plate__label">{COPY.updated}</span>
        <span className="plate__value plate__value--time">{updatedClock}</span>
      </div>
    </div>
  );
}