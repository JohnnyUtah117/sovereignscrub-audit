import { Skeleton } from "@/components/ui/skeleton";
import {
  apiErrorMessage,
  isEnterprisePro,
  shortPrincipal,
  useIsCallerAdmin,
  useMyAccount,
} from "@/hooks/useQueries";
import {
  GUEST_AUDIT_LIMIT,
  selectGuestAuditsRemaining,
  useSession,
} from "@/lib/session";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Coins } from "lucide-react";

const CHIP =
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-wider";

/** Header status cluster: guest quota, or principal + tier + credits for signed-in users. */
export default function AccountStatus() {
  const { identity, isAuthenticated } = useInternetIdentity();
  const remaining = useSession(selectGuestAuditsRemaining);
  const account = useMyAccount();
  const admin = useIsCallerAdmin();

  if (!isAuthenticated) {
    return (
      <div
        className="flex items-center gap-2 text-xs text-muted-foreground"
        data-ocid="account.guest_status"
      >
        <span
          className={`${CHIP} border-border bg-muted text-muted-foreground`}
        >
          Guest
        </span>
        <span>
          <span className="font-display text-sm font-semibold text-foreground">
            {remaining}
          </span>{" "}
          of {GUEST_AUDIT_LIMIT} free audits left
        </span>
      </div>
    );
  }

  const principal = identity?.getPrincipal().toText() ?? "";

  return (
    <div
      className="flex flex-wrap items-center gap-2 text-xs"
      data-ocid="account.status"
    >
      <span
        className="hash-text !text-xs"
        title={principal}
        data-ocid="account.principal"
      >
        {principal ? shortPrincipal(principal) : "—"}
      </span>
      {account.isLoading ? (
        <Skeleton className="h-5 w-32" data-ocid="account.loading_state" />
      ) : account.isError ? (
        <span
          className={`${CHIP} border-destructive/60 text-destructive`}
          title={apiErrorMessage(account.error)}
          data-ocid="account.error_state"
        >
          Account unavailable
        </span>
      ) : account.data ? (
        <>
          <span
            className={`${CHIP} ${
              isEnterprisePro(account.data)
                ? "border-accent/50 bg-accent/10 text-accent"
                : "border-border bg-muted text-muted-foreground"
            }`}
            data-ocid="account.tier_badge"
          >
            {isEnterprisePro(account.data) ? "EnterprisePro" : "Standard"}
          </span>
          <span
            className="inline-flex items-center gap-1.5 text-muted-foreground"
            data-ocid="account.credits"
          >
            <Coins className="size-3.5" aria-hidden />
            Credits
            <span className="font-display text-sm font-semibold tabular-nums text-foreground">
              {account.data.creditsBalance.toLocaleString()}
            </span>
          </span>
        </>
      ) : null}
      {admin.data && (
        <span
          className={`${CHIP} border-warning/50 bg-warning/10 text-warning`}
          data-ocid="account.admin_badge"
        >
          Admin
        </span>
      )}
    </div>
  );
}
