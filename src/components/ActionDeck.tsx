/** The action deck: three primary buttons (Top up, Faucet, Start/Stop)
 *  + a retry affordance when an action fails ambiguously.
 *
 *  Each button gets its own action-runner slot so a failed faucet
 *  claim doesn't lock out a top-up.
 */
import { useActionRunner } from "../state/actionRunner";
import { topUp, faucetClaim, showerStart, showerStop } from "../api/client";
import type { ApiErrorView } from "../domain/errors";
import { COPY } from "./copy";

interface ActionDeckProps {
  isOn: boolean;
  onActionDone: () => void;
}

export function ActionDeck({ isOn, onActionDone }: ActionDeckProps) {
  const topUpRun = useActionRunner(onActionDone);
  const faucetRun = useActionRunner(onActionDone);
  const showerRun = useActionRunner(onActionDone);

  const showerLabel = showerRun.inFlight
    ? isOn ? COPY.stopPending : COPY.startPending
    : isOn ? COPY.stop : COPY.start;

  return (
    <div className="deck" role="group" aria-label="Shower actions">
      <button
        className="btn btn--primary"
        disabled={topUpRun.inFlight}
        onClick={() => topUpRun.run((key) => topUp("15000", key))}
        aria-busy={topUpRun.inFlight || undefined}
      >
        {topUpRun.inFlight ? COPY.topUpPending : COPY.topUp}
      </button>
      {topUpRun.error && (
        <ActionError error={topUpRun.error} onDismiss={topUpRun.dismiss} retryable={topUpRun.error.kind !== "definitive"} onRetry={topUpRun.retry} />
      )}
      {topUpRun.success && (
        <ActionSuccess message={topUpRun.success.message} onDismiss={topUpRun.dismiss} />
      )}
      <button
        className="btn"
        disabled={faucetRun.inFlight}
        onClick={() => faucetRun.run((key) => faucetClaim(key))}
        aria-busy={faucetRun.inFlight || undefined}
      >
        {faucetRun.inFlight ? COPY.faucetPending : COPY.faucet}
      </button>
      {faucetRun.error && (
        <ActionError error={faucetRun.error} onDismiss={faucetRun.dismiss} retryable={faucetRun.error.kind !== "definitive"} onRetry={faucetRun.retry} />
      )}
      {faucetRun.success && (
        <ActionSuccess message={faucetRun.success.message} onDismiss={faucetRun.dismiss} />
      )}
      <button
        className={`btn btn--${isOn ? "danger" : "accent"}`}
        disabled={showerRun.inFlight}
        onClick={() => showerRun.run(() => (isOn ? showerStop() : showerStart()))}
        aria-busy={showerRun.inFlight || undefined}
      >
        {showerLabel}
      </button>
      {showerRun.error && (
        <ActionError error={showerRun.error} onDismiss={showerRun.dismiss} retryable={showerRun.error.kind !== "definitive"} onRetry={showerRun.retry} />
      )}
      {showerRun.success && (
        <ActionSuccess message={showerRun.success.message} onDismiss={showerRun.dismiss} />
      )}
    </div>
  );
}

function ActionError({
  error, onDismiss, retryable, onRetry,
}: {
  error: ApiErrorView;
  onDismiss: () => void;
  retryable: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="action-error" role="alert">
      <span className="action-error__title">{error.title}</span>
      {error.lines.length > 0 && (
        <div className="action-error__lines">
          {error.lines.map((l, i) => (
            <p key={i} className="action-error__line">{l}</p>
          ))}
        </div>
      )}
      <span className="action-error__actions">
        {retryable && (
          <button className="btn btn--small btn--ghost" onClick={onRetry} type="button">
            {COPY.retry}
          </button>
        )}
        <button className="btn btn--small btn--ghost" onClick={onDismiss} type="button" aria-label="Dismiss error">
            Dismiss
          </button>
      </span>
    </div>
  );
}

function ActionSuccess({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="action-success" role="status" aria-live="polite">
      <span>{message}</span>
      <button className="btn btn--small btn--ghost" onClick={onDismiss} type="button" aria-label="Dismiss">
        Dismiss
      </button>
    </div>
  );
}
