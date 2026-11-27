import { Button } from "@/components/ui/button";
import { downloadBytes } from "@/lib/metadata";
import type { ScrubResult } from "@/lib/types";
import { Download, ShieldCheck } from "lucide-react";
import HashRow from "./HashRow";
import SeverityBadge from "./SeverityBadge";
import type { LastDownload } from "./useInspector";

interface ResultPanelProps {
  result: ScrubResult;
  download: LastDownload | null;
}

export default function ResultPanel({ result, download }: ResultPanelProps) {
  return (
    <section
      data-ocid="result.panel"
      aria-label="Scrub result"
      className="animate-fade-up overflow-hidden rounded-lg border bg-card shadow-subtle"
    >
      <div
        aria-hidden
        className="h-0.5 origin-left animate-redact-sweep bg-accent motion-reduce:animate-none"
      />
      <div className="space-y-5 p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="label-caps flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-success" aria-hidden />
              Scrub complete
            </p>
            <h2
              className="mt-1 truncate font-display text-lg font-semibold"
              title={result.fileName}
            >
              {result.fileName}
            </h2>
            <p className="text-xs text-muted-foreground">{result.category}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">Original risk</span>
            <SeverityBadge severity={result.severity} />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <HashRow
            label="Pre-scrub SHA-256"
            value={result.preScrubHash}
            ocid="result.pre_hash"
          />
          <HashRow
            label="Post-scrub SHA-256"
            value={result.postScrubHash}
            ocid="result.post_hash"
          />
        </div>
        <HashRow
          label="IPFS CIDv1 (raw, sha2-256, base32)"
          value={result.ipfsCid}
          ocid="result.cid"
        />

        <div data-ocid="result.stripped">
          <p className="label-caps">
            Stripped fields ·{" "}
            <span className="font-display text-sm normal-case tracking-normal text-foreground tabular-nums">
              {result.strippedFieldCount}
            </span>
          </p>
          {result.strippedTags.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              No metadata fields were present. The file was re-hashed unchanged.
            </p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {result.strippedTags.map((tag) => (
                <li
                  key={tag}
                  className="rounded border bg-background/70 px-2 py-0.5 font-mono text-[0.6875rem] text-muted-foreground"
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>

        {download && (
          <Button
            type="button"
            variant="secondary"
            data-ocid="result.download_button"
            onClick={() =>
              downloadBytes(download.bytes, download.name, download.mime)
            }
          >
            <Download aria-hidden />
            Download {download.name} again
          </Button>
        )}
      </div>
    </section>
  );
}
