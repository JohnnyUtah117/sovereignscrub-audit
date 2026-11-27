export type Severity = "low" | "high" | "critical";

/** Differential-privacy epsilon values offered by the OSDP scheduler. */
export type OsdpEpsilon = 0.5 | 1 | 2;

export const OSDP_EPSILONS: readonly OsdpEpsilon[] = [0.5, 1, 2];

/** Result of scrubbing one document, entirely computed in the browser. */
export interface ScrubResult {
  fileName: string;
  category: string;
  preScrubHash: string;
  postScrubHash: string;
  ipfsCid: string;
  strippedTags: string[];
  severity: Severity;
  strippedFieldCount: number;
}

export interface BatchResult extends ScrubResult {
  /** Stable identity for list rendering. */
  id: string;
  /** Epoch milliseconds when the file finished scrubbing. */
  scrubbedAt: number;
}

export interface OsdpSettings {
  enabled: boolean;
  epsilon: OsdpEpsilon;
  /** Maximum gap between releases, in minutes. */
  maxGapMinutes: number;
  /** Delay sampled from the epsilon-calibrated distribution, in minutes. */
  sampledDelayMinutes: number | null;
  /** Epoch milliseconds of the scheduled release, or null when unscheduled. */
  scheduledReleaseTime: number | null;
}

export const DEFAULT_OSDP_SETTINGS: OsdpSettings = {
  enabled: false,
  epsilon: 1,
  maxGapMinutes: 60,
  sampledDelayMinutes: null,
  scheduledReleaseTime: null,
};

export const SEVERITY_RANK: Record<Severity, number> = {
  low: 1,
  high: 2,
  critical: 3,
};
