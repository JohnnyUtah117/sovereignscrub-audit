import ErrorBanner from "@/components/ErrorBanner";
import ProbabilityTable from "@/components/scheduler/ProbabilityTable";
import SamplerPanel from "@/components/scheduler/SamplerPanel";
import SettingsPanel from "@/components/scheduler/SettingsPanel";
import { useSession } from "@/lib/session";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Lock } from "lucide-react";

export default function SchedulerPage() {
  const { isAuthenticated } = useInternetIdentity();
  const epsilon = useSession((s) => s.osdp.epsilon);
  const gap = useSession((s) => s.osdp.maxGapMinutes);

  return (
    <section data-ocid="scheduler.page" className="space-y-6">
      <div className="animate-fade-up">
        <p className="label-caps">OSDP Release Scheduler</p>
        <h1 className="mt-1 text-2xl font-semibold md:text-3xl">
          Break batch timing correlation
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">
          Anti-batching adds one-sided noise to the release time so a burst of
          scrubbed files cannot be linked by when they appear. The delay is
          sampled locally in your browser with secure randomness. The epsilon
          and the release time are stored with the certificate when you commit.
        </p>
      </div>

      {!isAuthenticated && (
        <ErrorBanner
          variant="info"
          data-ocid="scheduler.guest_banner"
          title="Guest mode"
          message="You can try the sampler without signing in. These settings stay in this browser session and are not written to the backend."
        />
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-6">
          <SettingsPanel />
          <SamplerPanel />
        </div>
        <div className="min-w-0 space-y-6">
          <ProbabilityTable selected={epsilon} gapMinutes={gap} />
          <div
            data-ocid="scheduler.inspector_note"
            className="animate-fade-up flex items-start gap-3 rounded-lg border border-accent/40 bg-accent/10 p-4"
          >
            <Lock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            <div className="min-w-0 text-sm">
              <p className="font-display font-semibold">
                Commit happens in the Inspector
              </p>
              <p className="mt-1 text-muted-foreground">
                Sampling only previews the release. Go to the Inspector tab to
                scrub a file and commit its certificate with this epsilon and
                release time.
              </p>
              <Link
                to="/"
                data-ocid="scheduler.inspector_link"
                className="transition-smooth mt-3 inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-secondary px-3 text-sm font-medium text-secondary-foreground hover:bg-secondary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Open Inspector
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
