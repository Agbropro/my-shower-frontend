/** The activity-log drawer: a slide-in panel that lazily fetches
 *  `/ledger` on first open. Shows rows in server order (never
 *  re-sorted). Empty state, loading state, and error+retry.
 */
import { useEffect } from "react";
import type { LedgerEntry } from "../domain/types";
import { fmtDelta, fmtLedgerTime, fmtMonetary } from "../lib/format";
import { useLedger } from "../state/useLedger";
import { COPY } from "./copy";

interface LedgerDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function LedgerDrawer({ open, onClose }: LedgerDrawerProps) {
  const ledger = useLedger(open);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="drawer" role="dialog" aria-modal="true" aria-label={COPY.ledgerTitle}>
      <header className="drawer__header">
        <h2 className="drawer__title">{COPY.ledgerTitle}</h2>
        <button className="btn btn--ghost" onClick={onClose} aria-label={COPY.ledgerClose}>
          ×
        </button>
      </header>
      <div className="drawer__body">
        {ledger.loading && (
          <p className="drawer__status" role="status">{COPY.loading}</p>
        )}
        {ledger.error && !ledger.loading && (
          <div className="drawer__error" role="alert">
            <p>{ledger.error.title}</p>
            {ledger.error.lines.map((l, i) => (
              <p key={i} className="drawer__error-line">{l}</p>
            ))}
            <button className="btn btn--small" onClick={() => void ledger.fetch()}>
              {COPY.retry}
            </button>
          </div>
        )}
        {ledger.entries !== null && !ledger.loading && (
          ledger.entries.length === 0 ? (
            <p className="drawer__status">{COPY.ledgerEmpty}</p>
          ) : (
            <ul className="ledger" aria-label={`${ledger.entries.length} entries`}>
              {ledger.entries.map((e) => (
                <LedgerRow key={e.id} entry={e} />
              ))}
            </ul>
          )
        )}
      </div>
      {!ledger.loading && ledger.entries !== null && ledger.entries.length > 0 && (
        <footer className="drawer__footer">
          <button className="btn btn--ghost btn--small" onClick={() => void ledger.fetch()}>
            Refresh
          </button>
        </footer>
      )}
    </div>
  );
}

function LedgerRow({ entry }: { entry: LedgerEntry }) {
  const typeLabel = labelForType(entry.entry_type);
  const deltaCls = entry.credit_delta.startsWith("-")
    ? "ledger-row__delta ledger-row__delta--negative"
    : "ledger-row__delta ledger-row__delta--positive";
  const monetary = fmtMonetary(entry.currency, entry.monetary_equivalent);
  const time = fmtLedgerTime(entry.created_at);

  return (
    <li className="ledger-row">
      <span className="ledger-row__type">{typeLabel}</span>
      <span className={deltaCls}>{fmtDelta(entry.credit_delta)}</span>
      <span className="ledger-row__monetary">{monetary}</span>
      <span className="ledger-row__time">{time}</span>
    </li>
  );
}

function labelForType(t: LedgerEntry["entry_type"]): string {
  switch (t) {
    case "GRANT": return "Grant";
    case "CONSUME": return "Use";
    case "EXPIRE": return "Expire";
    case "ADJUSTMENT": return "Adjust";
  }
}
