import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiErrorMessage, useVerifyByHashOrCid } from "@/hooks/useQueries";
import { Loader2, SearchCheck, SearchX } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import CopyHash from "./CopyHash";
import PdpBadge, { formatTimestamp } from "./PdpBadge";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="label-caps">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** Public lookup by SHA-256 hash or IPFS CID. Shows no owner information. */
export default function VerifyLookup() {
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const result = useVerifyByHashOrCid(submitted);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const value = input.trim();
    if (!value) {
      setInputError("Enter a SHA-256 hash or an IPFS CID to verify.");
      setSubmitted("");
      return;
    }
    setInputError(null);
    setSubmitted(value);
    if (value === submitted) void result.refetch();
  };

  const cert = result.data;
  const loading = submitted !== "" && (result.isLoading || result.isFetching);

  return (
    <section
      data-ocid="ledger.verify.section"
      aria-labelledby="verify-heading"
      className="rounded-lg border bg-card p-4 shadow-subtle md:p-6"
    >
      <p className="label-caps">Public verification</p>
      <h2 id="verify-heading" className="mt-1 text-xl font-semibold">
        Verify a hash or CID
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Open to everyone, no sign-in needed. Look up a post-scrub hash, a
        pre-scrub hash or an IPFS CID against the on-chain ledger.
      </p>

      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-4 flex flex-col gap-2 sm:flex-row"
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="verify-input" className="sr-only">
            SHA-256 hash or IPFS CID
          </label>
          <Input
            id="verify-input"
            data-ocid="ledger.verify.input"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (inputError) setInputError(null);
            }}
            placeholder="SHA-256 hash or IPFS CID (bafy…)"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={inputError ? true : undefined}
            aria-describedby={inputError ? "verify-input-error" : undefined}
            className="h-11 font-mono text-sm"
          />
        </div>
        <Button
          type="submit"
          data-ocid="ledger.verify.submit_button"
          disabled={loading}
          className="h-11 gap-2 sm:min-w-28"
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <SearchCheck className="size-4" aria-hidden />
          )}
          Verify
        </Button>
      </form>

      {inputError && (
        <p
          id="verify-input-error"
          role="alert"
          data-ocid="ledger.verify.field_error"
          className="mt-2 text-sm text-destructive"
        >
          {inputError}
        </p>
      )}

      <div className="mt-4" aria-live="polite">
        {loading && (
          <div data-ocid="ledger.verify.loading_state" className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {!loading && result.isError && (
          <ErrorBanner
            data-ocid="ledger.verify.error_state"
            title="Lookup failed"
            message={apiErrorMessage(result.error)}
            action={{ label: "Retry", onClick: () => void result.refetch() }}
          />
        )}

        {!loading && !result.isError && submitted !== "" && cert === null && (
          <div
            data-ocid="ledger.verify.not_found_state"
            className="flex items-start gap-3 rounded-lg border border-dashed p-4"
          >
            <SearchX
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <div className="min-w-0">
              <p className="font-semibold">Not found</p>
              <p className="break-all text-sm text-muted-foreground">
                No certificate on the ledger matches{" "}
                <span className="font-mono">{submitted}</span>. Check the value
                and try again.
              </p>
            </div>
          </div>
        )}

        {!loading && cert && (
          <div
            data-ocid="ledger.verify.success_state"
            className="rounded-lg border border-success/50 bg-success/5 p-4"
          >
            <p className="flex items-center gap-2 font-display text-base font-semibold text-success">
              <SearchCheck className="size-5" aria-hidden />
              Verified on-chain
            </p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Certificate ID">
                <span className="break-all font-mono">{cert.id}</span>
              </Field>
              <Field label="File category">{cert.fileCategory}</Field>
              <Field label="Post-scrub hash">
                <CopyHash
                  value={cert.postScrubHash}
                  label="post-scrub hash"
                  ocid="ledger.verify.copy_hash_button"
                  edge={12}
                />
              </Field>
              <Field label="IPFS CID">
                <CopyHash
                  value={cert.ipfsCid}
                  label="IPFS CID"
                  ocid="ledger.verify.copy_cid_button"
                  edge={12}
                />
              </Field>
              <Field label="Stripped fields">{cert.strippedTags.length}</Field>
              <Field label="Certificate time">
                {formatTimestamp(cert.createdAt) ?? "Unknown"}
              </Field>
              <Field label="Filecoin PDP">
                <PdpBadge
                  verified={cert.pdpVerified}
                  lastChecked={cert.pdpLastChecked}
                  ocid="ledger.verify.pdp_badge"
                />
              </Field>
            </dl>
          </div>
        )}
      </div>
    </section>
  );
}
