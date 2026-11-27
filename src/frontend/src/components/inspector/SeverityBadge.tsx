import type { Severity } from "@/lib/types";

const LABEL: Record<Severity, string> = {
  low: "Low",
  high: "High",
  critical: "Critical",
};

export default function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className={`severity-${severity}`} data-ocid={`severity.${severity}`}>
      {LABEL[severity]}
    </span>
  );
}
