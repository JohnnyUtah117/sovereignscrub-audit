import ErrorBanner from "@/components/ErrorBanner";
import { Skeleton } from "@/components/ui/skeleton";
import { apiErrorMessage, useSystemTelemetry } from "@/hooks/useQueries";
import { Activity, FileCheck2, Fuel } from "lucide-react";
import { AdminPanel } from "./AdminPanel";

const TRILLION = 1_000_000_000_000n;

/** Format a raw cycle count as trillions of cycles ("1.234 TC"). */
function formatCycles(cycles: bigint): string {
  const whole = cycles / TRILLION;
  const fraction = ((cycles % TRILLION) * 1000n) / TRILLION;
  return `${whole.toLocaleString()}.${fraction.toString().padStart(3, "0")} TC`;
}

export function TelemetryPanel() {
  const telemetry = useSystemTelemetry();

  return (
    <AdminPanel
      ocid="admin.telemetry.panel"
      icon={Activity}
      title="System telemetry"
      description="Live counters read from the canister."
    >
      {telemetry.isLoading ? (
        <div
          data-ocid="admin.telemetry.loading_state"
          className="grid gap-3 sm:grid-cols-2"
        >
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : telemetry.isError ? (
        <ErrorBanner
          data-ocid="admin.telemetry.error_state"
          title="Telemetry unavailable"
          message={apiErrorMessage(telemetry.error)}
          action={{
            label: "Retry",
            onClick: () => void telemetry.refetch(),
            disabled: telemetry.isFetching,
          }}
        />
      ) : telemetry.data ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          <div
            data-ocid="admin.telemetry.certificates_card"
            className="rounded-md border bg-background p-4"
          >
            <dt className="label-caps flex items-center gap-2">
              <FileCheck2 className="size-3.5" aria-hidden />
              Total certificates
            </dt>
            <dd className="mt-2 font-mono text-3xl font-semibold tabular-nums">
              {telemetry.data.totalCertificates.toLocaleString()}
            </dd>
          </div>
          <div
            data-ocid="admin.telemetry.cycles_card"
            className="rounded-md border bg-background p-4"
          >
            <dt className="label-caps flex items-center gap-2">
              <Fuel className="size-3.5" aria-hidden />
              Canister cycle balance
            </dt>
            <dd className="mt-2 font-mono text-3xl font-semibold tabular-nums">
              {formatCycles(telemetry.data.cycleBalance)}
            </dd>
            <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
              {telemetry.data.cycleBalance.toLocaleString()} cycles
            </p>
          </div>
        </dl>
      ) : null}
    </AdminPanel>
  );
}
