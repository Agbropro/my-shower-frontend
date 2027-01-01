/** The root app component. Owns:
 *  - the main state poll (`useShowerState`)
 *  - the scene tick (8fps frame clock, paused under reduced-motion)
 *  - the activity-log drawer open/close
 *
 *  No context: everything is passed down as props.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useShowerState } from "../state/useShowerState";
import { useDocumentVisibility } from "../hooks/useDocumentVisibility";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { isStale } from "../use-cases/staleness";
import { Scene } from "../art";
import { HudStrip } from "./HudStrip";
import { GrantList } from "./GrantList";
import { ActionDeck } from "./ActionDeck";
import { LedgerDrawer } from "./LedgerDrawer";
import { BannerStack } from "./BannerStack";
import { Footer } from "./Footer";
import { LoadingScreen } from "./LoadingScreen";
import { FRAME_MS } from "../art/frames";
import { COPY } from "./copy";

export function BathhouseApp() {
  const { state, pending, refresh } = useShowerState();
  const visible = useDocumentVisibility();
  const reduced = usePrefersReducedMotion();
  const [tick, setTick] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // 8fps scene tick — only while mode is ON, visible, and not reduced.
  const mode = state.phase !== "connecting" ? state.value.shower_state : "OFF";
  const isOn = mode === "ON";

  useEffect(() => {
    if (!isOn || !visible || reduced) {
      setTick(0);
      return;
    }
    const id = setInterval(() => setTick((t) => t + 1), FRAME_MS);
    return () => clearInterval(id);
  }, [isOn, visible, reduced]);

  const onActionDone = useCallback(() => {
    void refresh();
  }, [refresh]);

  // First paint: connecting
  if (state.phase === "connecting") {
    return <LoadingScreen />;
  }

  const val = state.value;
  const offline = state.phase === "offline";
  const stale = offline || isStale(state.at, Date.now());
  const asOfIso = val.as_of;

  return (
    <div className="app">
      <BannerStack
        offline={offline}
        stale={stale}
        actionError={null}
        onDismissAction={() => {}}
      />

      <main className="app__main">
        <header className="app__header">
          <h1 className="title">{COPY.title}</h1>
          <p className="subtitle">{COPY.subtitle}</p>
        </header>

        <section className="app__scene" aria-label="Shower scene">
          <Scene mode={mode} tick={reduced ? 0 : tick} />
          {pending && (
            <div className="scene-pending" role="status" aria-busy="true">
              <span className="scene-pending__dot" aria-hidden="true" />
            </div>
          )}
        </section>

        <HudStrip state={val} />
        <GrantList grants={val.grants} />
        <ActionDeck isOn={isOn} onActionDone={onActionDone} />

        <div className="app__secondary">
          <button
            className="btn btn--ghost"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
          >
            {COPY.ledger}
          </button>
        </div>
      </main>

      <LedgerDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <Footer
        online={!offline}
        lastSyncMs={state.at}
        rateCardVersion={val.rate_card_version}
        multiplier={val.multiplier}
      />
    </div>
  );
}
