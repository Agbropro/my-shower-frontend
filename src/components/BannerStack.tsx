/** Banner stack: dismissible alerts for connection problems.
 *  - `offline`: persistent, not dismissable until reconnected.
 *  - `stale`: amber indicator, dismissable.
 *  - `definitive errors from actions`: auto-dismiss after 8s, or on click.
 */
import { useState, useEffect } from "react";
import type { ApiErrorView } from "../domain/errors";
import { COPY } from "./copy";

interface BannerStackProps {
  offline: boolean;
  stale: boolean;
  actionError: ApiErrorView | null;
  onDismissAction: () => void;
}

const AUTO_DISMISS_MS = 8000;

export function BannerStack({ offline, stale, actionError, onDismissAction }: BannerStackProps) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(false);
  }, [actionError]);

  useEffect(() => {
    if (actionError === null || dismissed) return;
    const id = setTimeout(() => setDismissed(true), AUTO_DISMISS_MS);
    return () => clearTimeout(id);
  }, [actionError, dismissed]);

  return (
    <div className="banner-stack" aria-live="assertive">
      {offline && (
        <div className="banner banner--offline" role="alert">
          <span className="banner__icon" aria-hidden="true" />
          <span className="banner__body">{COPY.offline}</span>
        </div>
      )}
      {stale && !offline && (
        <div className="banner banner--stale" role="status">
          <span className="banner__icon" aria-hidden="true" />
          <span className="banner__body">{COPY.stale}</span>
        </div>
      )}
      {actionError !== null && !dismissed && (
        <div className="banner banner--error" role="alert">
          <span className="banner__icon" aria-hidden="true" />
          <span className="banner__body">
            <strong>{actionError.title}</strong>
            {actionError.lines.length > 0 && ` — ${actionError.lines[0]}`}
          </span>
          <button
            className="banner__close"
            onClick={() => { setDismissed(true); onDismissAction(); }}
            aria-label="Dismiss error"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
