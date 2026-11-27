import AccountStatus from "@/components/AccountStatus";
import AuthControl from "@/components/AuthControl";
import ErrorBanner from "@/components/ErrorBanner";
import { useIsCallerAdmin, useSessionExpired } from "@/hooks/useQueries";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Link } from "@tanstack/react-router";
import { ShieldHalf } from "lucide-react";
import type { ReactNode } from "react";

const TABS = [
  {
    to: "/",
    label: "Metadata Inspector",
    short: "Inspector",
    ocid: "nav.inspector.tab",
  },
  {
    to: "/scheduler",
    label: "OSDP Release Scheduler",
    short: "Scheduler",
    ocid: "nav.scheduler.tab",
  },
  {
    to: "/ledger",
    label: "Provenance Ledger",
    short: "Ledger",
    ocid: "nav.ledger.tab",
  },
] as const;

const TAB_BASE =
  "transition-smooth relative -mb-px inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
const TAB_ACTIVE = "!border-accent !text-accent";

export default function Layout({ children }: { children: ReactNode }) {
  const { login, isAuthenticated, isLoggingIn } = useInternetIdentity();
  const { expired, dismiss } = useSessionExpired();
  const admin = useIsCallerAdmin();
  const year = new Date().getFullYear();
  const host = encodeURIComponent(window.location.hostname);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {expired && (
        <ErrorBanner
          strip
          variant="warning"
          data-ocid="session.expired_banner"
          title="Session expired"
          message="Your Internet Identity session is no longer valid. Sign in again to keep committing certificates."
          action={{
            label: isLoggingIn ? "Signing in…" : "Sign in again",
            disabled: isLoggingIn,
            onClick: () => {
              dismiss();
              login();
            },
          }}
          onDismiss={dismiss}
        />
      )}

      <header className="border-b bg-card shadow-subtle">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 md:px-8">
          <Link
            to="/"
            data-ocid="nav.brand.link"
            className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-background text-accent">
              <ShieldHalf className="size-5" aria-hidden />
            </span>
            <span className="truncate font-display text-base font-semibold uppercase tracking-wide md:text-lg">
              Sovereign Scrub &amp; Audit
            </span>
          </Link>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-2">
            <AccountStatus />
            <AuthControl />
          </div>
        </div>
      </header>

      <nav
        aria-label="Primary"
        className="border-b bg-background"
        data-ocid="nav.tabs"
      >
        <div className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-2 md:px-7">
          {TABS.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              data-ocid={tab.ocid}
              activeOptions={{ exact: tab.to === "/" }}
              className={TAB_BASE}
              activeProps={{ className: TAB_ACTIVE, "aria-current": "page" }}
            >
              <span className="hidden md:inline">{tab.label}</span>
              <span className="md:hidden">{tab.short}</span>
            </Link>
          ))}
          {isAuthenticated && admin.data && (
            <Link
              to="/admin"
              data-ocid="nav.admin.tab"
              className={TAB_BASE}
              activeProps={{ className: TAB_ACTIVE, "aria-current": "page" }}
            >
              Admin
            </Link>
          )}
        </div>
      </nav>

      <main className="bg-grid flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8">
          {children}
        </div>
      </main>

      <footer className="border-t bg-muted/40">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-center md:flex-row md:px-8 md:text-left">
          <p className="font-mono text-xs text-muted-foreground">
            Zero-upload · client-side only · all processing occurs in the
            browser sandbox
          </p>
          <p className="text-xs text-muted-foreground">
            © {year}. Built with love using{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${host}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              caffeine.ai
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
