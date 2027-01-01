/** The grant list: compact cards showing each credit lot's remaining
 *  amount, source, and expiry countdown. Expired or fully-spent
 *  grants are dimmed + labeled "not spendable".
 */
import { useState, useEffect } from "react";
import type { Grant } from "../domain/types";
import { fmtGrant } from "../lib/format";
import { isGrantExpired, isGrantSpent } from "../use-cases/grants";
import { COPY } from "./copy";

interface GrantListProps {
  grants: Grant[];
}

export function GrantList({ grants }: GrantListProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (grants.length === 0) {
    return (
      <div className="grant-list" aria-label="No grants yet">
        <p className="grant-list__empty">{COPY.ledgerEmpty}</p>
      </div>
    );
  }

  return (
    <div className="grant-list" aria-label="Credit lots">
      {grants.map((g) => {
        const expired = isGrantExpired(g, now) && !isGrantSpent(g);
        const spent = isGrantSpent(g);
        const cls = ["grant-card", expired ? "grant-card--expired" : "", spent ? "grant-card--spent" : ""]
          .filter(Boolean)
          .join(" ");
        return (
          <div key={g.id} className={cls} aria-label={fmtGrant(g, now)}>
            <span className="grant-card__body">{fmtGrant(g, now)}</span>
            <span className="grant-card__price">{g.currency} {g.purchase_price_paid}</span>
          </div>
        );
      })}
    </div>
  );
}
