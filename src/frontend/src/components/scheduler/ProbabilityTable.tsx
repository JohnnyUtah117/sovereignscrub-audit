import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { expectedDelayMinutes, zeroDelayProbability } from "@/lib/osdp";
import { OSDP_EPSILONS, type OsdpEpsilon } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ProbabilityTableProps {
  selected: OsdpEpsilon;
  gapMinutes: number;
}

export default function ProbabilityTable({
  selected,
  gapMinutes,
}: ProbabilityTableProps) {
  return (
    <div
      data-ocid="scheduler.probability_panel"
      className="animate-fade-up rounded-lg border bg-card shadow-subtle"
    >
      <div className="border-b p-4">
        <p className="label-caps">Illustrative probabilities</p>
        <h2 className="mt-1 text-xl font-semibold">
          Zero-delay chance by epsilon
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          p0 = 1 / (1 + e^ε). Remaining probability is spread uniformly over (0,{" "}
          {gapMinutes}] minutes.
        </p>
      </div>
      <Table data-ocid="scheduler.probability_table">
        <TableHeader>
          <TableRow>
            <TableHead>Epsilon ε</TableHead>
            <TableHead className="text-right">P(delay = 0)</TableHead>
            <TableHead className="text-right">Mean delay</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {OSDP_EPSILONS.map((eps, index) => {
            const active = eps === selected;
            return (
              <TableRow
                key={eps}
                data-ocid={`scheduler.probability_row.${index + 1}`}
                data-state={active ? "selected" : undefined}
                className={cn(active && "bg-muted/60")}
              >
                <TableCell className="font-mono">
                  {eps.toFixed(1)}
                  {active && (
                    <span className="ml-2 font-mono text-[0.6875rem] uppercase tracking-widest text-accent">
                      Selected
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {(zeroDelayProbability(eps) * 100).toFixed(1)}%
                </TableCell>
                <TableCell className="text-right font-mono">
                  {expectedDelayMinutes(eps, gapMinutes).toFixed(1)} min
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
