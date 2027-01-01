/** Footer: connection status dot, last-sync age, rate-card version,
 *  and the "server-authoritative" note.
 */
import { useState, useEffect } from "react";
import { COPY } from "./copy";

interface FooterProps {
  online: boolean;
  /** Local ms of the last successful poll, or null. */
  lastSyncMs: number | null;
  rateCardVersion: number | null;
  multiplier: string | null;
}

export function Footer({ online, lastSyncMs, rateCardVersion, multiplier }: FooterProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <footer className="footer" role="contentinfo">
      <div className="footer__status" role="status" aria-live="off">
        <span className={`dot ${online ? "dot--online" : "dot--offline"}`} aria-hidden="true" />
        <span>{online ? COPY.online : COPY.offlineShort}</span>
        {lastSyncMs !== null && (
          <span className="footer__age">
            {(() => {
              const s = Math.max(0, Math.floor((now - lastSyncMs) / 1000));
              return `${s}s ${COPY.lastSync}`;
            })()}
          </span>
        )}
      </div>
      {rateCardVersion !== null && multiplier !== null && (
        <div className="footer__rate">
          <span className="footer__rate-v">v{rateCardVersion}</span>
          <span className="footer__rate-x">×{multiplier}</span>
        </div>
      )}
      <div className="footer__note">{COPY.footerNote}</div>
    </footer>
  );
}
