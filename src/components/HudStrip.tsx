/** The HUD: a row of stat plates at the top of the app. The Spen-dable
 *  plate is the hero (largest). All values render from the server
 *  snapshot — no local computation. */
import { useState, useEffect } from "react";
import type { ShowerState } from "../domain/types";
import { COPY } from "./copy";
import { fmtSpendable, fmtBurn, fmtRateCard } from "../lib/format";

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

  return (
    <div className="hud" role="status" aria-live="off">
      <div className="plate plate--hero" aria-label={`${COPY.spendable}: ${fmtSpendable(state.spendable_credits)}`}>
        <span className="plate__label">{COPY.spendable}</span>
        <span className="plate__value plate__value--hero">{fmtSpendable(state.spendable_credits)}</span>
        <span className="plate__unit">cr</span>
      </div>
      <div className="plate" aria-label={`${COPY.balance}: ${fmtSpendable(state.balance)}`}>
        <span className="plate__label">{COPY.balance}</span>
        <span className="plate__value">{fmtSpendable(state.balance)}</span>
      </div>
      <div className="plate" aria-label={`${COPY.state}: ${isOn ? COPY.on : COPY.off}`}>
        <span className="plate__label">{COPY.state}</span>
        <span className={`plate__value plate__value--state ${isOn ? "is-on" : "is-off"}`}>
          <span className={`lamp-dot ${isOn ? "lamp-dot--on" : "lamp-dot--off"}`} aria-hidden="true" />
          {isOn ? COPY.on : COPY.off}
        </span>
      </div>
      <div className="plate" aria-label={`${COPY.burn}: ${fmtBurn(state.burn_rate_per_second)} per second`}>
        <span className="plate__label">{COPY.burn}</span>
        <span className="plate__value">{fmtBurn(state.burn_rate_per_second)}<span className="plate__unit">/s</span></span>
      </div>
      <div className="plate" aria-label={`${COPY.rateCard}: version ${state.rate_card_version}, multiplier ${state.multiplier}`}>
        <span className="plate__label">{COPY.rateCard}</span>
        <span className="plate__value">{fmtRateCard(state.multiplier, state.rate_card_version)}</span>
      </div>
      <div className="plate plate--meta">
        <span className="plate__label">{COPY.updated}</span>
        <span className="plate__value plate__value--time">
          {(() => {
            const at = Date.parse(state.as_of);
            if (Number.isNaN(at)) return "—";
            const d = new Date(at);
            const pad = (n: number) => String(n).padStart(2, "0");
            return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
          })()}
        </span>
      </div>
    </div>
  );
}