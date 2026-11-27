import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "@/lib/session";
import { Eye, Trash2 } from "lucide-react";
import SeverityBadge from "./SeverityBadge";

function shortHash(hash: string): string {
  return hash.length > 20 ? `${hash.slice(0, 10)}…${hash.slice(-8)}` : hash;
}

/** Enterprise Pro batch results for this session. */
export default function BatchTable() {
  const batch = useSession((s) => s.batchResults);
  const setCurrentResult = useSession((s) => s.setCurrentResult);
  const clearBatchResults = useSession((s) => s.clearBatchResults);

  return (
    <section
      data-ocid="batch.panel"
      aria-label="Batch results"
      className="animate-fade-up overflow-hidden rounded-lg border bg-card shadow-subtle"
    >
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <p className="label-caps">Batch results · {batch.length}</p>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          data-ocid="batch.clear_button"
          disabled={batch.length === 0}
          onClick={clearBatchResults}
        >
          <Trash2 aria-hidden />
          Clear
        </Button>
      </div>
      {batch.length === 0 ? (
        <div
          data-ocid="batch.empty_state"
          className="p-6 text-center text-sm text-muted-foreground"
        >
          Scrubbed files from a batch are listed here with their hashes and
          CIDs.
        </div>
      ) : (
        <Table data-ocid="batch.table">
          <TableHeader>
            <TableRow className="sticky top-0 bg-card">
              <TableHead>File</TableHead>
              <TableHead>Risk</TableHead>
              <TableHead className="text-right">Fields</TableHead>
              <TableHead>Post-scrub SHA-256</TableHead>
              <TableHead>CID</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batch.map((row, i) => (
              <TableRow
                key={row.id}
                data-ocid={`batch.row.${i + 1}`}
                className="h-10"
              >
                <TableCell className="max-w-48 truncate" title={row.fileName}>
                  {row.fileName}
                </TableCell>
                <TableCell>
                  <SeverityBadge severity={row.severity} />
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {row.strippedFieldCount}
                </TableCell>
                <TableCell
                  className="hash-text !text-xs"
                  title={row.postScrubHash}
                >
                  {shortHash(row.postScrubHash)}
                </TableCell>
                <TableCell className="hash-text !text-xs" title={row.ipfsCid}>
                  {shortHash(row.ipfsCid)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-ocid={`batch.view_button.${i + 1}`}
                    onClick={() => setCurrentResult(row)}
                    aria-label={`Show details for ${row.fileName}`}
                  >
                    <Eye aria-hidden />
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
