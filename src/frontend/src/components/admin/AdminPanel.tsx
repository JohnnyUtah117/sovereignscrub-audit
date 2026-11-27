import { cn } from "@/lib/utils";
import { Principal } from "@icp-sdk/core/principal";
import { CheckCircle2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface AdminPanelProps {
  title: string;
  description: ReactNode;
  icon: LucideIcon;
  ocid: string;
  children: ReactNode;
  className?: string;
}

/** Shared framed section used by every admin tool. */
export function AdminPanel({
  title,
  description,
  icon: Icon,
  ocid,
  children,
  className,
}: AdminPanelProps) {
  return (
    <section
      data-ocid={ocid}
      className={cn(
        "animate-fade-up min-w-0 rounded-lg border bg-card p-4 md:p-5",
        className,
      )}
    >
      <header className="mb-4 flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-md border bg-secondary text-accent">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold md:text-lg">{title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

export function SuccessNote({
  message,
  ocid,
}: {
  message: ReactNode;
  ocid: string;
}) {
  return (
    <output
      data-ocid={ocid}
      className="flex items-start gap-2 rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm"
    >
      <CheckCircle2
        className="mt-0.5 size-4 shrink-0 text-success"
        aria-hidden
      />
      <span className="min-w-0 break-words">{message}</span>
    </output>
  );
}

export function FieldError({
  message,
  ocid,
}: { message: string; ocid: string }) {
  return (
    <p
      id={`${ocid}-msg`}
      role="alert"
      data-ocid={ocid}
      className="mt-1 text-xs text-destructive"
    >
      {message}
    </p>
  );
}

/** Parse principal text; returns the principal or an error message. */
export function parsePrincipalText(
  raw: string,
): { principal: Principal } | { error: string } {
  const text = raw.trim();
  if (!text) return { error: "Enter a principal." };
  let principal: Principal;
  try {
    principal = Principal.fromText(text);
  } catch {
    return {
      error: "Not a valid principal. Check the text and try again.",
    };
  }
  if (principal.isAnonymous()) {
    return { error: "The anonymous principal cannot be used here." };
  }
  return { principal };
}

/** Parse a positive whole number into a bigint; returns value or an error. */
export function parsePositiveNat(
  raw: string,
  label: string,
): { value: bigint } | { error: string } {
  const text = raw.trim();
  if (!text) return { error: `Enter ${label}.` };
  if (!/^\d+$/.test(text)) {
    return { error: `${capitalise(label)} must be a whole number.` };
  }
  const value = BigInt(text);
  if (value <= 0n) return { error: `${capitalise(label)} must be above zero.` };
  return { value };
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
