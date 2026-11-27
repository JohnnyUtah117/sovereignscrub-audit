import { Switch } from "@/components/ui/switch";
import {
  POLICY_KEYS,
  POLICY_LABELS,
  type PolicyKey,
  type RedactionPolicy,
} from "@/lib/metadata";
import { Lock, SlidersHorizontal } from "lucide-react";

interface PolicyPanelProps {
  policy: RedactionPolicy;
  editable: boolean;
  disabled: boolean;
  onChange: (key: PolicyKey, value: boolean) => void;
}

export default function PolicyPanel({
  policy,
  editable,
  disabled,
  onChange,
}: PolicyPanelProps) {
  const off = POLICY_KEYS.filter((k) => !policy[k]).length;
  return (
    <section
      data-ocid="policy.panel"
      aria-label="Redaction policy"
      className="rounded-lg border bg-card p-4 shadow-subtle"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="label-caps">Redaction policy</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {editable
              ? off > 0
                ? `${off} categor${off === 1 ? "y" : "ies"} will be kept in the cleaned file.`
                : "All categories are stripped."
              : "All categories are always stripped. Policy control is an Enterprise Pro feature."}
          </p>
        </div>
        {editable ? (
          <SlidersHorizontal
            className="size-4 shrink-0 text-accent"
            aria-hidden
          />
        ) : (
          <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        )}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {POLICY_KEYS.map((key) => {
          const id = `policy-${key}`;
          return (
            <li
              key={key}
              className="flex items-start justify-between gap-3 rounded-md border bg-background/60 px-3 py-2"
            >
              <label htmlFor={id} className="min-w-0 text-sm">
                <span className="block font-medium">
                  {POLICY_LABELS[key].label}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {POLICY_LABELS[key].hint}
                </span>
              </label>
              <Switch
                id={id}
                data-ocid={`policy.toggle.${key}`}
                checked={editable ? policy[key] : true}
                disabled={!editable || disabled}
                onCheckedChange={(v) => onChange(key, v)}
                className="mt-0.5"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
