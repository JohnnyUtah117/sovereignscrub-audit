import { cn } from "@/lib/utils";
import { AlertTriangle, Info, OctagonAlert, X } from "lucide-react";
import type { ReactNode } from "react";

type BannerVariant = "error" | "warning" | "info";

interface ErrorBannerProps {
  variant?: BannerVariant;
  title?: string;
  message: ReactNode;
  onDismiss?: () => void;
  action?: { label: string; onClick: () => void; disabled?: boolean };
  /** Strip style (full-bleed, bottom border only) versus an inline panel. */
  strip?: boolean;
  className?: string;
  "data-ocid"?: string;
}

const VARIANTS: Record<
  BannerVariant,
  { box: string; icon: typeof Info; iconClass: string }
> = {
  error: {
    box: "bg-destructive/10 border-destructive/50 text-foreground",
    icon: OctagonAlert,
    iconClass: "text-destructive",
  },
  warning: {
    box: "bg-warning/10 border-warning/50 text-foreground",
    icon: AlertTriangle,
    iconClass: "text-warning",
  },
  info: {
    box: "bg-accent/10 border-accent/40 text-foreground",
    icon: Info,
    iconClass: "text-accent",
  },
};

export default function ErrorBanner({
  variant = "error",
  title,
  message,
  onDismiss,
  action,
  strip = false,
  className,
  "data-ocid": ocid = "banner",
}: ErrorBannerProps) {
  const { box, icon: Icon, iconClass } = VARIANTS[variant];
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      data-ocid={ocid}
      className={cn(
        "animate-fade-up flex items-start gap-3 border px-4 py-3 text-sm",
        strip ? "border-x-0 border-t-0" : "rounded-lg shadow-subtle",
        box,
        className,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconClass)} aria-hidden />
      <div className="min-w-0 flex-1 break-words">
        {title && <p className="font-display font-semibold">{title}</p>}
        <p className={cn(title && "text-muted-foreground")}>{message}</p>
      </div>
      {action && (
        <button
          type="button"
          data-ocid={`${ocid}.action_button`}
          onClick={action.onClick}
          disabled={action.disabled}
          className="transition-smooth min-h-8 shrink-0 rounded-md border border-border bg-secondary px-3 text-xs font-medium text-secondary-foreground hover:bg-secondary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          data-ocid={`${ocid}.close_button`}
          onClick={onDismiss}
          aria-label="Dismiss"
          className="transition-smooth -m-1 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
