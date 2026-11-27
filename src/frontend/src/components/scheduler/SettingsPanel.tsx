import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import {
  MAX_GAP_MINUTES,
  MIN_GAP_MINUTES,
  validateGapMinutes,
  zeroDelayProbability,
} from "@/lib/osdp";
import { useSession } from "@/lib/session";
import { OSDP_EPSILONS, type OsdpEpsilon } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useState } from "react";

/** Clearing a sample whenever a parameter changes keeps the stored release honest. */
const CLEAR_SAMPLE = { sampledDelayMinutes: null, scheduledReleaseTime: null };

export default function SettingsPanel() {
  const osdp = useSession((s) => s.osdp);
  const updateOsdp = useSession((s) => s.updateOsdp);
  const [gapDraft, setGapDraft] = useState(String(osdp.maxGapMinutes));
  const gapError = validateGapMinutes(gapDraft);

  const handleGapChange = (value: string) => {
    setGapDraft(value);
    if (validateGapMinutes(value) === null) {
      const next = Number(value.trim());
      if (next !== osdp.maxGapMinutes) {
        updateOsdp({ maxGapMinutes: next, ...CLEAR_SAMPLE });
      }
    }
  };

  const handleEpsilonChange = (value: string) => {
    const next = Number(value) as OsdpEpsilon;
    if (next !== osdp.epsilon) updateOsdp({ epsilon: next, ...CLEAR_SAMPLE });
  };

  return (
    <div
      data-ocid="scheduler.settings_panel"
      className="animate-fade-up rounded-lg border bg-card shadow-subtle"
    >
      <div className="flex items-start justify-between gap-4 border-b p-4">
        <div className="min-w-0">
          <p className="label-caps">Timing noise</p>
          <h2 className="mt-1 text-xl font-semibold">
            Zero-Inflated Uniform release delay
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Off by default. When off, the release time equals the current time.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-1">
          <Label htmlFor="osdp-enabled" className="text-sm">
            {osdp.enabled ? "On" : "Off"}
          </Label>
          <Switch
            id="osdp-enabled"
            data-ocid="scheduler.noise_toggle"
            checked={osdp.enabled}
            aria-label="Enable Zero-Inflated Uniform timing noise"
            onCheckedChange={(checked) =>
              updateOsdp({ enabled: checked, ...CLEAR_SAMPLE })
            }
          />
        </div>
      </div>

      <div
        className={cn(
          "grid gap-6 p-4 md:grid-cols-2",
          !osdp.enabled && "opacity-70",
        )}
      >
        <fieldset className="min-w-0 space-y-3">
          <legend className="label-caps mb-2">Privacy parameter ε</legend>
          <RadioGroup
            data-ocid="scheduler.epsilon_radio"
            value={String(osdp.epsilon)}
            onValueChange={handleEpsilonChange}
            className="grid-cols-3 gap-2"
          >
            {OSDP_EPSILONS.map((eps, index) => {
              const id = `osdp-eps-${index}`;
              const active = osdp.epsilon === eps;
              return (
                <Label
                  key={eps}
                  htmlFor={id}
                  data-ocid={`scheduler.epsilon_option.${index + 1}`}
                  className={cn(
                    "transition-smooth flex min-h-11 cursor-pointer flex-col items-start gap-1 rounded-md border bg-background px-3 py-2 hover:border-accent/60",
                    active && "border-accent bg-muted",
                  )}
                >
                  <span className="flex items-center gap-2 font-mono text-sm">
                    <RadioGroupItem value={String(eps)} id={id} />
                    {eps.toFixed(1)}
                  </span>
                  <span className="font-mono text-[0.6875rem] font-normal text-muted-foreground">
                    p0 {(zeroDelayProbability(eps) * 100).toFixed(1)}%
                  </span>
                </Label>
              );
            })}
          </RadioGroup>
        </fieldset>

        <div className="min-w-0 space-y-2">
          <Label htmlFor="osdp-gap" className="label-caps">
            Max gap g (minutes)
          </Label>
          <Input
            id="osdp-gap"
            data-ocid="scheduler.gap_input"
            type="number"
            inputMode="numeric"
            min={MIN_GAP_MINUTES}
            max={MAX_GAP_MINUTES}
            step={1}
            value={gapDraft}
            onChange={(e) => handleGapChange(e.target.value)}
            aria-invalid={gapError !== null}
            aria-describedby="osdp-gap-help"
            className="min-h-11 font-mono"
          />
          {gapError ? (
            <p
              id="osdp-gap-help"
              data-ocid="scheduler.gap_error"
              role="alert"
              className="text-sm text-destructive"
            >
              {gapError}
            </p>
          ) : (
            <p id="osdp-gap-help" className="text-sm text-muted-foreground">
              Whole minutes, {MIN_GAP_MINUTES} to {MAX_GAP_MINUTES}. Delays
              never exceed this gap.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
