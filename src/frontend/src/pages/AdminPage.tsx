import { CreditsTierPanel } from "@/components/admin/CreditsTierPanel";
import { EndpointsPanel } from "@/components/admin/EndpointsPanel";
import { FacilitatorsPanel } from "@/components/admin/FacilitatorsPanel";
import { TelemetryPanel } from "@/components/admin/TelemetryPanel";
import { TreasuryPanel } from "@/components/admin/TreasuryPanel";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsCallerAdmin } from "@/hooks/useQueries";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Lock } from "lucide-react";

export default function AdminPage() {
  const { isAuthenticated, isInitializing } = useInternetIdentity();
  const admin = useIsCallerAdmin();

  if (isInitializing || (isAuthenticated && admin.isLoading)) {
    return (
      <div data-ocid="admin.loading_state" className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!isAuthenticated || !admin.data) {
    return (
      <section
        data-ocid="admin.error_state"
        className="animate-fade-up grid min-h-64 place-items-center rounded-lg border border-dashed bg-card p-8 text-center"
      >
        <div className="max-w-sm space-y-2">
          <Lock className="mx-auto size-8 text-destructive" aria-hidden />
          <h1 className="text-xl font-semibold">Not authorised</h1>
          <p className="text-sm text-muted-foreground">
            The admin console is restricted to the canister administrator.
            {isAuthenticated
              ? ""
              : " Sign in with Internet Identity to continue."}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section data-ocid="admin.page" className="animate-fade-up space-y-4">
      <div>
        <p className="label-caps">Admin</p>
        <h1 className="mt-1 text-2xl font-semibold md:text-3xl">
          Administration
        </h1>
      </div>
      <TelemetryPanel />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <EndpointsPanel />
        <FacilitatorsPanel />
      </div>
      <CreditsTierPanel />
      <TreasuryPanel />
    </section>
  );
}
