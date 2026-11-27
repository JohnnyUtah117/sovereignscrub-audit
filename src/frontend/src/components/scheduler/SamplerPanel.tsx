import { Button } from "@/components/ui/button";
import {
  cryptoRandom,
  formatDelayMinutes,
  formatLocalTime,
  sampleZeroInflatedUniformDelay,
  validateGapMinutes,
} from "@/lib/osdp";
import { useSession } from "@/lib/session";
import { Clock, Dices, ShieldOff } from "lucide-react";
import { useState } from "react";

export default function SamplerPanel() {
  const osdp = useSession((s) => s.osdp);
  const updateOsdp = useSession((s) => s.updateOsdp);
  const [error, setError] = useState<string | null>(null);

  const gapInvalid = validateGapMinutes(String(osdp.maxGapMinutes)) !== null;
  const { sampledDelayMinutes: delay, scheduledReleaseTime: release } = osdp;
  const hasSample = delay !== null && release !== null;
  const windowStart = hasSample ? release - delay * 60_000 : null;

  const handleSample = () => {
    setError(null);
    try {
      const d = sampleZeroInflatedUniformDelay(
        osdp.epsilon,
        osdp.maxGapMinutes,
        cryptoRandom,
      );
      const now = Date.now();
      updateOsdp({
        sampledDelayMinutes: d,
        scheduledReleaseTime: now + Math.round(d * 60_000),
      });
    } catch {
      setError("Secure randomness is unavailable in this browser.");
    }
  };

  return (
    <div
      data-ocid="scheduler.sampler_panel"
      className="animate-fade-up rounded-lg border bg-card shadow-subtle"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <p className="label-caps">Sampler</p>
          <h2 className="mt-1 text-xl font-semibold">Scheduled release</h2>
        </div>
        <Button
          type="button"
          data-ocid="scheduler.sample_button"
          onClick={handleSample}
          disabled={!osdp.enabled || gapInvalid}
          className="min-h-11 rounded-md"
        >
          <Dices className="size-4" aria-hidden />
          Sample delay
        </Button>
      </div>

      <div className="p-4" aria-live="polite">
        {error && (
          <p
            data-ocid="scheduler.error_state"
            role="alert"
            className="mb-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {!osdp.enabled ? (
          <div
            data-ocid="scheduler.immediate_state"
            className="flex items-start gap-3 rounded-md border border-dashed bg-background p-4"
          >
            <ShieldOff
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <div className="text-sm">
              <p className="font-medium">Noise is off: immediate release</p>
              <p className="mt-1 text-muted-foreground">
                The release time equals the current time when you commit. Turn
                on timing noise to sample a delay.
              </p>
            </div>
          </div>
        ) : gapInvalid ? (
          <p
            data-ocid="scheduler.sample_blocked"
            className="text-sm text-muted-foreground"
          >
            Fix the max gap above to enable sampling.
          </p>
        ) : !hasSample ? (
          <div
            data-ocid="scheduler.empty_state"
            className="flex items-start gap-3 rounded-md border border-dashed bg-background p-4"
          >
            <Clock
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <p className="text-sm text-muted-foreground">
              No delay sampled yet. Press Sample delay to draw d for ε ={" "}
              {osdp.epsilon.toFixed(1)}, g = {osdp.maxGapMinutes} min.
            </p>
          </div>
        ) : (
          <dl
            data-ocid="scheduler.result_panel"
            className="grid gap-4 sm:grid-cols-3"
          >
            <div className="min-w-0 rounded-md border bg-background p-3">
              <dt className="label-caps">Sampled delay d</dt>
              <dd
                data-ocid="scheduler.sampled_delay"
                className="mt-1 font-display text-2xl font-semibold"
              >
                {formatDelayMinutes(delay)}
              </dd>
              <dd className="mt-1 font-mono text-[0.6875rem] text-muted-foreground">
                {delay === 0 ? "zero-inflation hit" : "uniform on (0, g]"}
              </dd>
            </div>
            <div className="min-w-0 rounded-md border bg-background p-3 sm:col-span-2">
              <dt className="label-caps">Release window</dt>
              <dd className="mt-1 break-words font-mono text-sm">
                <span className="text-muted-foreground">now </span>
                {windowStart !== null && formatLocalTime(windowStart)}
              </dd>
              <dd className="break-words font-mono text-sm">
                <span className="text-muted-foreground">to </span>
                <span
                  data-ocid="scheduler.release_time"
                  className="text-accent"
                >
                  {formatLocalTime(release)}
                </span>
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}
