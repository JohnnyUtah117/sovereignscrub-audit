import { cn } from "@/lib/utils";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

interface CopyHashProps {
  value: string;
  label: string;
  /** Keep this many leading and trailing characters. */
  edge?: number;
  full?: boolean;
  ocid: string;
  className?: string;
}

export function shortenValue(value: string, edge = 8): string {
  return value.length <= edge * 2 + 1
    ? value
    : `${value.slice(0, edge)}…${value.slice(-edge)}`;
}

/** Shortened hash or CID with a copy-to-clipboard button. */
export default function CopyHash({
  value,
  label,
  edge = 8,
  full = false,
  ocid,
  className,
}: CopyHashProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1", className)}>
      <span
        className={cn("hash-text", full ? "break-all" : "truncate")}
        title={value}
      >
        {full ? value : shortenValue(value, edge)}
      </span>
      <button
        type="button"
        data-ocid={ocid}
        onClick={() => void copy()}
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        className="transition-smooth -my-1 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
      >
        {copied ? (
          <Check className="size-3.5 text-success" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
    </span>
  );
}
