import ErrorBanner from "@/components/ErrorBanner";
import BatchTable from "@/components/inspector/BatchTable";
import CommitPanel from "@/components/inspector/CommitPanel";
import Dropzone from "@/components/inspector/Dropzone";
import FindingsPanel from "@/components/inspector/FindingsPanel";
import PolicyPanel from "@/components/inspector/PolicyPanel";
import QueueList from "@/components/inspector/QueueList";
import ResultPanel from "@/components/inspector/ResultPanel";
import { useInspector } from "@/components/inspector/useInspector";
import { Button } from "@/components/ui/button";
import { isEnterprisePro, useMyAccount } from "@/hooks/useQueries";
import { cleanFileName } from "@/lib/metadata";
import {
  GUEST_AUDIT_LIMIT,
  selectGuestAuditsRemaining,
  useSession,
} from "@/lib/session";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Eraser, Loader2, RotateCcw } from "lucide-react";

export default function InspectorPage() {
  const { isAuthenticated, login, isLoggingIn, isInitializing } =
    useInternetIdentity();
  const account = useMyAccount();
  const isPro = isAuthenticated && isEnterprisePro(account.data);
  const remaining = useSession(selectGuestAuditsRemaining);
  const currentResult = useSession((s) => s.currentResult);
  const batchCount = useSession((s) => s.batchResults.length);

  const inspector = useInspector(isPro);
  const { active, items } = inspector;
  const report = active?.report ?? null;
  const showQueue = isPro && items.length > 0;
  const download =
    currentResult &&
    inspector.lastDownload?.name === cleanFileName(currentResult.fileName)
      ? inspector.lastDownload
      : null;

  const scrubLabel = isPro
    ? `Scrub ${inspector.pendingCount} file${inspector.pendingCount === 1 ? "" : "s"}`
    : "Scrub metadata";
  const canScrub =
    !inspector.busy &&
    !inspector.scanning &&
    (isPro ? inspector.pendingCount > 0 : active?.status === "ready");

  return (
    <section data-ocid="inspector.page" className="space-y-6">
      <div className="animate-fade-up flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-caps">Metadata Inspector</p>
          <h1 className="mt-1 text-2xl font-semibold md:text-3xl">
            Inspect and scrub a document locally
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Reveal leaked EXIF, XMP, IPTC and document properties, strip them in
            your browser, then fingerprint the clean file with SHA-256 and an
            IPFS CID.
          </p>
        </div>
        {!isAuthenticated && (
          <p
            data-ocid="inspector.guest_quota"
            className="font-mono text-xs text-muted-foreground"
          >
            <span className="text-foreground">{remaining}</span> of{" "}
            {GUEST_AUDIT_LIMIT} guest scrubs left this session
          </p>
        )}
      </div>

      <div className="space-y-2" aria-live="polite">
        {inspector.limitReached && (
          <ErrorBanner
            variant="warning"
            data-ocid="inspector.guest_limit_banner"
            title="Guest limit reached"
            message={`Guests can scrub ${GUEST_AUDIT_LIMIT} files per browser session. Sign in with Internet Identity to keep scrubbing.`}
            onDismiss={inspector.dismissLimit}
            action={{
              label: isLoggingIn ? "Signing in…" : "Sign in",
              onClick: () => login(),
              disabled: isInitializing || isLoggingIn,
            }}
          />
        )}
        {inspector.notice && (
          <ErrorBanner
            variant="info"
            data-ocid="inspector.notice_banner"
            message={inspector.notice}
            onDismiss={inspector.dismissNotice}
          />
        )}
        {inspector.errors.map((message, i) => (
          <ErrorBanner
            key={`${i}-${message}`}
            data-ocid={`inspector.error_banner.${i + 1}`}
            title="File could not be processed"
            message={message}
            onDismiss={inspector.clearErrors}
          />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="animate-fade-up space-y-4">
          <Dropzone
            multiple={isPro}
            busy={inspector.busy}
            onFiles={inspector.addFiles}
          />
          {showQueue && (
            <QueueList
              items={items}
              activeId={active?.id ?? null}
              disabled={inspector.busy}
              onSelect={inspector.setActiveId}
              onRemove={inspector.removeItem}
            />
          )}
          <PolicyPanel
            policy={inspector.policy}
            editable={isPro}
            disabled={inspector.busy}
            onChange={(key, value) =>
              inspector.setPolicy((prev) => ({ ...prev, [key]: value }))
            }
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="lg"
              data-ocid="inspector.scrub_button"
              disabled={!canScrub}
              onClick={() => void inspector.scrub()}
            >
              {inspector.busy ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <Eraser aria-hidden />
              )}
              {inspector.busy ? "Scrubbing…" : scrubLabel}
            </Button>
            {items.length > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="lg"
                data-ocid="inspector.reset_button"
                disabled={inspector.busy}
                onClick={inspector.reset}
              >
                <RotateCcw aria-hidden />
                Clear files
              </Button>
            )}
            {!canScrub && items.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Add a file to enable scrubbing.
              </p>
            )}
          </div>
        </div>

        <div className="animate-fade-up" style={{ animationDelay: "50ms" }}>
          <FindingsPanel
            report={report}
            scanning={active?.status === "scanning"}
            fileName={active?.file.name ?? null}
            appliedPolicy={
              active?.status === "done" ? (active.appliedPolicy ?? null) : null
            }
          />
        </div>
      </div>

      {currentResult && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ResultPanel result={currentResult} download={download} />
          <CommitPanel
            key={currentResult.postScrubHash}
            result={currentResult}
          />
        </div>
      )}

      {isPro && (batchCount > 0 || items.length > 1) && <BatchTable />}
    </section>
  );
}
