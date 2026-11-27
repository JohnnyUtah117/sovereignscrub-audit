import CertificateTable from "@/components/ledger/CertificateTable";
import VerifyLookup from "@/components/ledger/VerifyLookup";
import { Skeleton } from "@/components/ui/skeleton";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Fingerprint, LockKeyhole } from "lucide-react";

function LedgerSection() {
  const { isAuthenticated, isInitializing, login, isLoggingIn } =
    useInternetIdentity();

  if (isInitializing) {
    return (
      <div data-ocid="ledger.session.loading_state" className="space-y-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div
        data-ocid="ledger.signin_prompt"
        className="grid min-h-44 place-items-center rounded-lg border border-dashed p-8 text-center"
      >
        <div className="max-w-sm space-y-3">
          <LockKeyhole
            className="mx-auto size-8 text-muted-foreground"
            aria-hidden
          />
          <p className="font-semibold">Sign in to view your ledger</p>
          <p className="text-sm text-muted-foreground">
            Your audit certificates are tied to your Internet Identity. Guests
            can still verify any hash or CID above.
          </p>
          <button
            type="button"
            data-ocid="ledger.signin_button"
            onClick={() => login()}
            disabled={isLoggingIn}
            className="transition-smooth inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          >
            <Fingerprint className="size-4" aria-hidden />
            {isLoggingIn ? "Signing in…" : "Sign in with Internet Identity"}
          </button>
        </div>
      </div>
    );
  }

  return <CertificateTable />;
}

export default function LedgerPage() {
  return (
    <section data-ocid="ledger.page" className="animate-fade-up space-y-6">
      <div>
        <p className="label-caps">Provenance Ledger</p>
        <h1 className="mt-1 text-2xl font-semibold md:text-3xl">
          On-chain provenance and Filecoin PDP
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Only hashes, CIDs, tag names and timing metadata are committed. Raw
          files never leave your browser.
        </p>
      </div>

      <VerifyLookup />

      <section
        data-ocid="ledger.mine.section"
        aria-labelledby="mine-heading"
        className="rounded-lg border bg-card p-4 shadow-subtle md:p-6"
      >
        <p className="label-caps">Your ledger</p>
        <h2 id="mine-heading" className="mt-1 mb-4 text-xl font-semibold">
          My audit certificates
        </h2>
        <LedgerSection />
      </section>
    </section>
  );
}
