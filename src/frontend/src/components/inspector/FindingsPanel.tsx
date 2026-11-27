import { Switch } from "@/components/ui/switch";
import type {
  FindingCategory,
  PolicyKey,
  RedactionPolicy,
  ScanReport,
} from "@/lib/metadata";
import { SEVERITY_RANK } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CheckCircle2, EyeOff, FileSearch } from "lucide-react";
import { useId, useMemo, useState } from "react";
import SeverityBadge from "./SeverityBadge";

interface FindingsPanelProps {
  report: ScanReport | null;
  scanning: boolean;
  fileName: string | null;
  /** Policy applied by a finished scrub, or null before scrubbing. */
  appliedPolicy: RedactionPolicy | null;
}

const CATEGORY_LABEL: Record<FindingCategory, string> = {
  Location: "Location",
  Device: "Device",
  Author: "Author",
  Timestamp: "Timestamp",
  Software: "Software",
  Path: "Local path",
  Document: "Document",
  Embedded: "Embedded",
};

export default function FindingsPanel({
  report,
  scanning,
  fileName,
  appliedPolicy,
}: FindingsPanelProps) {
  const [reveal, setReveal] = useState(false);
  const revealId = useId();

  const sorted = useMemo(
    () =>
      report
        ? [...report.findings].sort(
            (a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity],
          )
        : [],
    [report],
  );

  if (scanning) {
    return (
      <div
        data-ocid="findings.loading_state"
        className="space-y-3 rounded-lg border bg-card p-4 shadow-subtle"
      >
        <p className="label-caps">Scanning {fileName ?? "file"} locally…</p>
        {["a", "b", "c", "d"].map((id) => (
          <div key={id} className="h-10 animate-pulse rounded-md bg-muted" />
        ))}
      </div>
    );
  }

  if (!report) {
    return (
      <div
        data-ocid="findings.empty_state"
        className="grid min-h-56 place-items-center rounded-lg border border-dashed bg-card/40 p-6 text-center"
      >
        <div className="space-y-2">
          <FileSearch
            className="mx-auto size-8 text-muted-foreground"
            aria-hidden
          />
          <p className="font-display text-base font-medium">
            No file inspected yet
          </p>
          <p className="text-sm text-muted-foreground">
            Findings appear here with a severity grade, ready for one-click
            scrubbing.
          </p>
        </div>
      </div>
    );
  }

  const uncovered = report.containers.filter(
    (c) => !report.findings.some((f) => f.source === c.source),
  );

  return (
    <div
      data-ocid="findings.panel"
      className="animate-fade-up rounded-lg border bg-card shadow-subtle"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <p className="label-caps">Pre-scrub risk scan</p>
          <p
            className="mt-1 truncate font-display text-base font-semibold"
            title={fileName ?? ""}
          >
            {fileName}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">Overall</span>
          <SeverityBadge severity={report.severity} />
        </div>
      </div>

      {sorted.length === 0 ? (
        <div
          data-ocid="findings.clean_state"
          className="flex items-start gap-3 p-4"
        >
          <CheckCircle2
            className="mt-0.5 size-5 shrink-0 text-success"
            aria-hidden
          />
          <div>
            <p className="font-medium">No readable hidden metadata found</p>
            <p className="text-sm text-muted-foreground">
              {uncovered.length > 0
                ? `Metadata containers were detected (${uncovered.map((c) => c.label).join(", ")}) and will still be stripped.`
                : "This file carries none of the tracked metadata containers. Scrubbing still produces a verified hash and CID."}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 border-b px-4 py-2">
            <p className="text-xs text-muted-foreground">
              {sorted.length} finding{sorted.length === 1 ? "" : "s"}
            </p>
            <label
              htmlFor={revealId}
              className="flex items-center gap-2 text-xs text-muted-foreground"
            >
              <EyeOff className="size-3.5" aria-hidden />
              Reveal values
              <Switch
                id={revealId}
                data-ocid="findings.reveal_toggle"
                checked={reveal}
                onCheckedChange={setReveal}
              />
            </label>
          </div>
          <ul
            className="max-h-[28rem] divide-y overflow-y-auto"
            data-ocid="findings.list"
          >
            {sorted.map((f, i) => {
              const stripped = appliedPolicy?.[f.source as PolicyKey] === true;
              return (
                <li
                  key={f.id}
                  data-ocid={`findings.item.${i + 1}`}
                  className={cn(
                    "flex flex-col gap-1.5 px-4 py-3",
                    `rule-${f.severity}`,
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 break-all font-mono text-xs font-semibold">
                      {f.tag}
                    </span>
                    <span className="rounded border px-1.5 py-0.5 font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                      {CATEGORY_LABEL[f.category]}
                    </span>
                    <span className="ml-auto flex items-center gap-2">
                      {stripped && (
                        <span className="font-mono text-[0.625rem] uppercase tracking-wider text-success">
                          Stripped
                        </span>
                      )}
                      <SeverityBadge severity={f.severity} />
                    </span>
                  </div>
                  <p
                    className={cn(
                      "w-fit max-w-full break-all font-mono text-xs",
                      reveal && !stripped ? "text-foreground" : "redaction-bar",
                    )}
                    aria-label={
                      reveal && !stripped ? undefined : "Value hidden"
                    }
                  >
                    {f.value}
                  </p>
                </li>
              );
            })}
          </ul>
          {uncovered.length > 0 && (
            <p className="border-t px-4 py-2 text-xs text-muted-foreground">
              Also present, not decoded:{" "}
              {uncovered.map((c) => c.label).join(", ")}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
