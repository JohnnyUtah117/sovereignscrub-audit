import { timestampToDate } from "@/hooks/useQueries";
import { cn } from "@/lib/utils";
import { ShieldAlert, ShieldCheck } from "lucide-react";

interface PdpBadgeProps {
  verified: boolean;
  lastChecked?: bigint;
  ocid: string;
}

export function formatTimestamp(timestamp: bigint | undefined): string | null {
  if (timestamp === undefined) return null;
  const date = timestampToDate(timestamp);
  return date
    ? date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;
}

/** Filecoin PDP status: Verified with last-checked time, or Unverified. */
export default function PdpBadge({
  verified,
  lastChecked,
  ocid,
}: PdpBadgeProps) {
  const checked = formatTimestamp(lastChecked);
  const Icon = verified ? ShieldCheck : ShieldAlert;
  return (
    <div className="flex flex-col items-start gap-1">
      <span
        data-ocid={ocid}
        className={cn(
          "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-wider",
          verified
            ? "border-success/50 bg-success/10 text-success"
            : "border-border bg-secondary text-muted-foreground",
        )}
      >
        <Icon className="size-3.5" aria-hidden />
        {verified ? "Verified" : "Unverified"}
      </span>
      {checked && (
        <span className="text-xs text-muted-foreground">Checked {checked}</span>
      )}
    </div>
  );
}
