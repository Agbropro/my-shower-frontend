/** Static UI copy. All user-facing text lives here for easy review
 *  and future i18n. */

export const COPY = {
  title: "my-shower",
  subtitle: "pay-per-shower, pixel edition",

  // HUD cells
  spendable: "Spendable",
  balance: "Balance",
  state: "State",
  burn: "Burn",
  baseRate: "Base",
  rateCard: "Rate",
  updated: "Updated",

  // Actions
  topUp: "Top up Rp 15,000",
  topUpPending: "Processing…",
  faucet: "Claim faucet (5 cr)",
  faucetPending: "Claiming…",
  start: "Start shower",
  stop: "Stop shower",
  startPending: "Starting…",
  stopPending: "Stopping…",
  ledger: "Activity log",
  retry: "Retry",

  // Banners
  offline: "Connection lost — showing last known state. Retrying…",
  stale: "Data may be stale — last update over 3s ago.",
  errorPrefix: "Error",

  // States
  on: "ON",
  off: "OFF",

  // Ledger
  ledgerEmpty: "No activity yet.",
  ledgerTitle: "Activity log",
  ledgerClose: "Close activity log",
  loading: "Loading…",

  // Footer
  footerNote: "All values are server-authoritative. The next poll is the source of truth.",
  lastSync: "last sync",
  connection: "connection",
  online: "online",
  offlineShort: "offline",
} as const;
