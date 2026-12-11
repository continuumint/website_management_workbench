/**
 * L1 — shared view shapes for the W-01 feature read functions.
 *
 * Feature modules compose these server-side views out of the typed read
 * snapshot shapes; they carry no wire contract of their own beyond what the
 * pinned engine surface already confirms (contract v0.2.1, engine commit
 * 11206a95).
 */

/** The subset of the pinned siteReadiness surface the operator screens show. */
export type SiteReadinessView = {
  configVersionState: string | null;
  marketingConnectionState: string | null;
  intakeCertified: boolean | null;
  openGates: readonly string[];
  expiredSessions: number | null;
  pendingReconciliations: number | null;
  openMonitoringEvents: number | null;
  recentFailedAttempts: number | null;
};
