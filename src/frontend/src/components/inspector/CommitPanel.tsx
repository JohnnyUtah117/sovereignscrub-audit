import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiErrorMessage,
  isEnterprisePro,
  useCommitAuditCertificate,
  useMyAccount,
} from "@/hooks/useQueries";
import { useSession } from "@/lib/session";
import type { ScrubResult } from "@/lib/types";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { BadgeCheck, Fingerprint, Stamp } from "lucide-react";
import HashRow from "./HashRow";

/** Commit action for the current scrub result. Only hashes, CID, tags and timing leave the browser. */
export default function CommitPanel({ result }: { result: ScrubResult }) {
  const { isAuthenticated, login, isInitializing, isLoggingIn } =
    useInternetIdentity();
  const account = useMyAccount();
  const commit = useCommitAuditCertificate();
  const osdp = useSession((s) => s.osdp);

  const submit = () => {
    const releaseTime =
      osdp.enabled && osdp.scheduledReleaseTime !== null
        ? BigInt(Math.round(osdp.scheduledReleaseTime)) * 1_000_000n
        : BigInt(Date.now()) * 1_000_000n;
    commit.mutate({
      preHash: result.preScrubHash,
      postHash: result.postScrubHash,
      cid: result.ipfsCid,
      category: result.category,
      tags: result.strippedTags,
      epsilon: osdp.enabled ? osdp.epsilon : null,
      releaseTime,
    });
  };

  const header = (
    <div className="flex items-center gap-2">
      <Stamp className="size-4 text-accent" aria-hidden />
      <p className="label-caps">Provenance certificate</p>
    </div>
  );

  let body: React.ReactNode;
  if (!isAuthenticated) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Committing a certificate records the hashes on the public ledger. Sign
          in to commit; guests can scrub but never write to the ledger.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled data-ocid="commit.submit_button">
            <Stamp aria-hidden />
            Commit certificate
          </Button>
          <Button
            type="button"
            variant="secondary"
            data-ocid="commit.signin_button"
            disabled={isInitializing || isLoggingIn}
            onClick={() => login()}
          >
            <Fingerprint aria-hidden />
            {isLoggingIn ? "Signing in…" : "Sign in with Internet Identity"}
          </Button>
        </div>
      </>
    );
  } else if (account.isLoading) {
    body = <Skeleton className="h-9 w-48" data-ocid="commit.loading_state" />;
  } else if (account.isError) {
    body = (
      <ErrorBanner
        data-ocid="commit.account_error"
        message={apiErrorMessage(account.error)}
        action={{ label: "Retry", onClick: () => void account.refetch() }}
      />
    );
  } else if (!isEnterprisePro(account.data)) {
    body = (
      <>
        <ErrorBanner
          variant="warning"
          data-ocid="commit.no_credits_banner"
          title="Credits required"
          message="Your Free account has 0 credits, and each committed certificate costs one credit. Add credits or upgrade to Pro to commit this scrub."
        />
        <Button type="button" disabled data-ocid="commit.submit_button">
          <Stamp aria-hidden />
          Commit certificate
        </Button>
      </>
    );
  } else if (commit.isSuccess) {
    body = (
      <div
        data-ocid="commit.success_state"
        className="flex items-start gap-3 rounded-lg border border-success/40 bg-success/10 p-3"
      >
        <BadgeCheck
          className="mt-0.5 size-5 shrink-0 text-success"
          aria-hidden
        />
        <div className="min-w-0 space-y-2">
          <p className="font-medium">Certificate committed</p>
          <HashRow
            label="Certificate ID"
            value={commit.data.id}
            ocid="commit.certificate_id"
          />
          <p className="text-xs text-muted-foreground">
            Find it any time in the Ledger tab or verify it by hash or CID.
          </p>
        </div>
      </div>
    );
  } else {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Sends only the two hashes, the CID, the file category,{" "}
          {result.strippedTags.length} stripped tag name
          {result.strippedTags.length === 1 ? "" : "s"} and the release time.
          The file never leaves your browser.
        </p>
        {commit.isError && (
          <ErrorBanner
            data-ocid="commit.error_state"
            title="Commit failed"
            message={apiErrorMessage(commit.error)}
            onDismiss={() => commit.reset()}
          />
        )}
        <Button
          type="button"
          data-ocid="commit.submit_button"
          disabled={commit.isPending}
          onClick={submit}
        >
          <Stamp aria-hidden />
          {commit.isPending ? "Committing…" : "Commit certificate"}
        </Button>
      </>
    );
  }

  return (
    <section
      data-ocid="commit.panel"
      aria-label="Commit certificate"
      className="animate-fade-up space-y-3 rounded-lg border bg-card p-4 shadow-subtle md:p-5"
    >
      {header}
      {body}
    </section>
  );
}
