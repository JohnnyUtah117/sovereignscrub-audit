import {
  DEFAULT_POLICY,
  type FileKind,
  MIME_BY_KIND,
  MetadataError,
  type RedactionPolicy,
  type ScanReport,
  downloadBytes,
  processFile,
  readBytes,
  scanBytes,
  validateFile,
} from "@/lib/metadata";
import { GUEST_AUDIT_LIMIT, useSession } from "@/lib/session";
import type { ScrubResult } from "@/lib/types";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useCallback, useRef, useState } from "react";

export type ItemStatus = "scanning" | "ready" | "scrubbing" | "done";

export interface QueueItem {
  id: string;
  file: File;
  status: ItemStatus;
  kind?: FileKind;
  bytes?: Uint8Array;
  report?: ScanReport;
  result?: ScrubResult;
  /** Policy that was applied when the item was scrubbed. */
  appliedPolicy?: RedactionPolicy;
}

export interface LastDownload {
  bytes: Uint8Array;
  name: string;
  mime: string;
}

const MAX_QUEUE = 25;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function describe(err: unknown, name: string): string {
  if (err instanceof MetadataError) return err.message;
  return `"${name}" could not be processed. The file may be damaged or use an unsupported structure.`;
}

/** State machine for the inspector: queue, scanning, scrubbing, limits and downloads. */
export function useInspector(isPro: boolean) {
  const { isAuthenticated } = useInternetIdentity();
  const guestCount = useSession((s) => s.guestAuditCount);
  const incrementGuestAudits = useSession((s) => s.incrementGuestAudits);
  const setCurrentResult = useSession((s) => s.setCurrentResult);
  const addBatchResult = useSession((s) => s.addBatchResult);

  const [items, setItems] = useState<QueueItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [policy, setPolicy] = useState<RedactionPolicy>(DEFAULT_POLICY);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [lastDownload, setLastDownload] = useState<LastDownload | null>(null);
  const itemsRef = useRef<QueueItem[]>([]);
  itemsRef.current = items;

  const patch = useCallback((id: string, change: Partial<QueueItem>) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...change } : i)),
    );
  }, []);

  const pushError = useCallback((message: string) => {
    setErrors((prev) => [...prev, message]);
  }, []);

  const addFiles = useCallback(
    (incoming: File[]) => {
      setNotice(null);
      setErrors([]);
      setLimitReached(false);
      if (incoming.length === 0) return;
      let files = incoming;
      if (!isPro && files.length > 1) {
        files = files.slice(0, 1);
        setNotice(
          "Batch processing is available to Enterprise Pro accounts. Only the first file was loaded.",
        );
      }
      const room = isPro ? MAX_QUEUE - itemsRef.current.length : 1;
      if (files.length > room) {
        pushError(
          `The queue holds at most ${MAX_QUEUE} files. Extra files were skipped.`,
        );
        files = files.slice(0, Math.max(room, 0));
      }
      const fresh: QueueItem[] = [];
      for (const file of files) {
        try {
          const kind = validateFile(file);
          fresh.push({
            id: crypto.randomUUID(),
            file,
            status: "scanning",
            kind,
          });
        } catch (err) {
          pushError(describe(err, file.name));
        }
      }
      if (fresh.length === 0) return;
      setItems((prev) => (isPro ? [...prev, ...fresh] : fresh));
      setActiveId(fresh[0].id);
      setLastDownload(null);
      for (const item of fresh) {
        void (async () => {
          try {
            const bytes = await readBytes(item.file);
            const kind = item.kind as FileKind;
            const report = await scanBytes(kind, bytes);
            patch(item.id, { status: "ready", bytes, report });
          } catch (err) {
            pushError(describe(err, item.file.name));
            setItems((prev) => prev.filter((i) => i.id !== item.id));
          }
        })();
      }
    },
    [isPro, patch, pushError],
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setActiveId((cur) => (cur === id ? null : cur));
  }, []);

  const reset = useCallback(() => {
    setItems([]);
    setActiveId(null);
    setErrors([]);
    setNotice(null);
    setLimitReached(false);
  }, []);

  const active =
    items.find((i) => i.id === activeId) ??
    (items.length > 0 ? items[0] : null);

  const scrub = useCallback(async () => {
    if (busy) return;
    if (!isAuthenticated && guestCount >= GUEST_AUDIT_LIMIT) {
      setLimitReached(true);
      return;
    }
    const current = itemsRef.current;
    const first = current.find((i) => i.id === activeId) ?? current[0];
    const targets = isPro
      ? current.filter((i) => i.status === "ready")
      : first && first.status === "ready"
        ? [first]
        : [];
    if (targets.length === 0) return;
    setBusy(true);
    setErrors([]);
    const applied = isPro ? policy : DEFAULT_POLICY;
    for (const [index, target] of targets.entries()) {
      if (!target.kind || !target.bytes || !target.report) continue;
      patch(target.id, { status: "scrubbing" });
      try {
        const out = await processFile(target.file, applied, {
          kind: target.kind,
          bytes: target.bytes,
          report: target.report,
        });
        const result: ScrubResult = {
          fileName: out.fileName,
          category: out.report.fileCategory,
          preScrubHash: out.preScrubHash,
          postScrubHash: out.postScrubHash,
          ipfsCid: out.ipfsCid,
          strippedTags: out.strippedTags,
          severity: out.report.severity,
          strippedFieldCount: out.strippedFieldCount,
        };
        const mime = MIME_BY_KIND[target.kind];
        if (index > 0) await pause(250);
        downloadBytes(out.cleanBytes, out.cleanName, mime);
        setLastDownload({ bytes: out.cleanBytes, name: out.cleanName, mime });
        setCurrentResult(result);
        if (isPro) addBatchResult(result);
        if (!isAuthenticated) incrementGuestAudits();
        patch(target.id, {
          status: "done",
          result,
          bytes: undefined,
          appliedPolicy: applied,
        });
      } catch (err) {
        pushError(describe(err, target.file.name));
        patch(target.id, { status: "ready" });
      }
    }
    setBusy(false);
  }, [
    activeId,
    addBatchResult,
    busy,
    guestCount,
    incrementGuestAudits,
    isAuthenticated,
    isPro,
    patch,
    policy,
    pushError,
    setCurrentResult,
  ]);

  const pendingCount = items.filter((i) => i.status === "ready").length;

  return {
    items,
    active,
    setActiveId,
    policy,
    setPolicy,
    errors,
    clearErrors: () => setErrors([]),
    notice,
    dismissNotice: () => setNotice(null),
    busy,
    scanning: items.some((i) => i.status === "scanning"),
    limitReached,
    dismissLimit: () => setLimitReached(false),
    lastDownload,
    pendingCount,
    addFiles,
    removeItem,
    reset,
    scrub,
  };
}
