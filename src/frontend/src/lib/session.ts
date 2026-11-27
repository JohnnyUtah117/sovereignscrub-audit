import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  type BatchResult,
  DEFAULT_OSDP_SETTINGS,
  type OsdpSettings,
  type ScrubResult,
} from "./types";

/** Free scrub audits a guest may run per browser session. */
export const GUEST_AUDIT_LIMIT = 3;

interface SessionState {
  /** Audits a guest has used this browser session (persisted in sessionStorage). */
  guestAuditCount: number;
  currentResult: ScrubResult | null;
  osdp: OsdpSettings;
  batchResults: BatchResult[];

  incrementGuestAudits: () => void;
  resetGuestAudits: () => void;
  setCurrentResult: (result: ScrubResult) => void;
  clearCurrentResult: () => void;
  updateOsdp: (patch: Partial<OsdpSettings>) => void;
  resetOsdp: () => void;
  addBatchResult: (result: ScrubResult) => BatchResult;
  removeBatchResult: (id: string) => void;
  clearBatchResults: () => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      guestAuditCount: 0,
      currentResult: null,
      osdp: DEFAULT_OSDP_SETTINGS,
      batchResults: [],

      incrementGuestAudits: () =>
        set((s) => ({
          guestAuditCount: Math.min(GUEST_AUDIT_LIMIT, s.guestAuditCount + 1),
        })),
      resetGuestAudits: () => set({ guestAuditCount: 0 }),
      setCurrentResult: (result) => set({ currentResult: result }),
      clearCurrentResult: () => set({ currentResult: null }),
      updateOsdp: (patch) => set((s) => ({ osdp: { ...s.osdp, ...patch } })),
      resetOsdp: () => set({ osdp: DEFAULT_OSDP_SETTINGS }),
      addBatchResult: (result) => {
        const entry: BatchResult = {
          ...result,
          id: crypto.randomUUID(),
          scrubbedAt: Date.now(),
        };
        set((s) => ({ batchResults: [entry, ...s.batchResults] }));
        return entry;
      },
      removeBatchResult: (id) =>
        set((s) => ({
          batchResults: s.batchResults.filter((b) => b.id !== id),
        })),
      clearBatchResults: () => set({ batchResults: [] }),
    }),
    {
      name: "scrub-session",
      storage: createJSONStorage(() => sessionStorage),
      // Only the guest counter survives a reload; documents and batches stay in memory.
      partialize: (state) => ({ guestAuditCount: state.guestAuditCount }),
    },
  ),
);

/** Remaining free audits for a guest, never negative. */
export function selectGuestAuditsRemaining(state: {
  guestAuditCount: number;
}): number {
  return Math.max(0, GUEST_AUDIT_LIMIT - state.guestAuditCount);
}
