import type { AuditCertificate } from "@/backend";
import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiErrorMessage, useUserCertificates } from "@/hooks/useQueries";
import {
  ChevronLeft,
  ChevronRight,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import CopyHash from "./CopyHash";
import PdpBadge, { formatTimestamp } from "./PdpBadge";
import VerifyPdpDialog from "./VerifyPdpDialog";

const PAGE_SIZE = 10;
const SKELETON_IDS = Array.from({ length: 4 }, (_, i) => `skeleton-${i}`);

/** Paginated table of the signed-in user's own certificates. */
export default function CertificateTable() {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AuditCertificate | null>(null);
  const query = useUserCertificates(page, PAGE_SIZE);

  const items = query.data?.items ?? [];
  const total = Number(query.data?.total ?? 0n);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const last = Math.min(total, page * PAGE_SIZE + items.length);
  // Keep the open dialog bound to the freshest copy of the certificate.
  const current = selected
    ? (items.find((c) => c.id === selected.id) ?? selected)
    : null;

  if (query.isError) {
    return (
      <ErrorBanner
        data-ocid="ledger.table.error_state"
        title="Could not load your ledger"
        message={apiErrorMessage(query.error)}
        action={{ label: "Retry", onClick: () => void query.refetch() }}
      />
    );
  }

  if (query.isLoading) {
    return (
      <div data-ocid="ledger.table.loading_state" className="space-y-2">
        {SKELETON_IDS.map((id) => (
          <Skeleton key={id} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (total === 0 && page === 0) {
    return (
      <div
        data-ocid="ledger.table.empty_state"
        className="grid min-h-48 place-items-center rounded-lg border border-dashed p-8 text-center"
      >
        <div className="max-w-sm space-y-2">
          <ScrollText
            className="mx-auto size-8 text-muted-foreground"
            aria-hidden
          />
          <p className="font-semibold">No certificates yet</p>
          <p className="text-sm text-muted-foreground">
            Scrub a file in the Metadata Inspector and commit its audit
            certificate. It will be listed here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        data-ocid="ledger.table"
        className="overflow-x-auto rounded-lg border"
      >
        <Table className="min-w-[56rem]">
          <TableHeader className="sticky top-0 bg-secondary">
            <TableRow>
              <TableHead>Cert ID</TableHead>
              <TableHead>Post-scrub hash</TableHead>
              <TableHead>IPFS CID</TableHead>
              <TableHead className="text-right">Stripped</TableHead>
              <TableHead>Timestamp</TableHead>
              <TableHead>Filecoin PDP</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((cert, index) => (
              <TableRow
                key={cert.id}
                data-ocid={`ledger.table.row.${index + 1}`}
              >
                <TableCell className="max-w-40 truncate font-mono text-xs">
                  <span title={cert.id}>{cert.id}</span>
                </TableCell>
                <TableCell>
                  <CopyHash
                    value={cert.postScrubHash}
                    label="post-scrub hash"
                    ocid={`ledger.table.copy_hash_button.${index + 1}`}
                  />
                </TableCell>
                <TableCell>
                  <CopyHash
                    value={cert.ipfsCid}
                    label="IPFS CID"
                    ocid={`ledger.table.copy_cid_button.${index + 1}`}
                  />
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {cert.strippedTags.length}
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">
                  {formatTimestamp(cert.createdAt) ?? "Unknown"}
                </TableCell>
                <TableCell>
                  <PdpBadge
                    verified={cert.pdpVerified}
                    lastChecked={cert.pdpLastChecked}
                    ocid={`ledger.table.pdp_badge.${index + 1}`}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-ocid={`ledger.table.verify_button.${index + 1}`}
                    onClick={() => setSelected(cert)}
                    className="min-h-9 gap-1.5 whitespace-nowrap"
                  >
                    <ShieldCheck className="size-4" aria-hidden />
                    Verify Filecoin PDP
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <nav
        aria-label="Ledger pagination"
        data-ocid="ledger.pagination"
        className="flex flex-wrap items-center justify-between gap-2"
      >
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing {first}–{last} of {total}
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-ocid="ledger.pagination_prev"
            disabled={page === 0 || query.isFetching}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="min-h-9 gap-1"
          >
            <ChevronLeft className="size-4" aria-hidden />
            Previous
          </Button>
          <span className="font-mono text-xs text-muted-foreground">
            {page + 1} / {pageCount}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-ocid="ledger.pagination_next"
            disabled={page + 1 >= pageCount || query.isFetching}
            onClick={() => setPage((p) => p + 1)}
            className="min-h-9 gap-1"
          >
            Next
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </nav>

      <VerifyPdpDialog cert={current} onClose={() => setSelected(null)} />
    </div>
  );
}
