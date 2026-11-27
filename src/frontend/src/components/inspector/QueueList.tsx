import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CheckCircle2, FileText, Loader2, X } from "lucide-react";
import SeverityBadge from "./SeverityBadge";
import type { QueueItem } from "./useInspector";

interface QueueListProps {
  items: QueueItem[];
  activeId: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

const STATUS_LABEL: Record<QueueItem["status"], string> = {
  scanning: "Scanning",
  ready: "Ready",
  scrubbing: "Scrubbing",
  done: "Scrubbed",
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function QueueList({
  items,
  activeId,
  disabled,
  onSelect,
  onRemove,
}: QueueListProps) {
  return (
    <section
      data-ocid="queue.panel"
      aria-label="Batch queue"
      className="rounded-lg border bg-card shadow-subtle"
    >
      <p className="label-caps border-b px-4 py-3">
        Batch queue · {items.length}
      </p>
      <ul className="max-h-64 divide-y overflow-y-auto">
        {items.map((item, i) => (
          <li
            key={item.id}
            data-ocid={`queue.item.${i + 1}`}
            className={cn(
              "flex items-center gap-2 px-2 py-1",
              item.id === activeId && "bg-accent/10",
            )}
          >
            <button
              type="button"
              data-ocid={`queue.select_button.${i + 1}`}
              onClick={() => onSelect(item.id)}
              className="transition-smooth flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-left hover:bg-secondary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <FileText
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{item.file.name}</span>
                <span className="block font-mono text-[0.6875rem] text-muted-foreground">
                  {formatSize(item.file.size)}
                </span>
              </span>
              {item.status === "scanning" ? (
                <Skeleton className="h-5 w-14" />
              ) : item.status === "scrubbing" ? (
                <Loader2
                  className="size-4 animate-spin text-accent"
                  aria-label="Scrubbing"
                />
              ) : item.status === "done" ? (
                <CheckCircle2
                  className="size-4 text-success"
                  aria-label="Scrubbed"
                />
              ) : item.report ? (
                <SeverityBadge severity={item.report.severity} />
              ) : null}
              <span className="sr-only">{STATUS_LABEL[item.status]}</span>
            </button>
            <button
              type="button"
              data-ocid={`queue.delete_button.${i + 1}`}
              aria-label={`Remove ${item.file.name}`}
              disabled={disabled}
              onClick={() => onRemove(item.id)}
              className="transition-smooth grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
