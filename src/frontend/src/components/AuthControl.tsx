import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";
import { Fingerprint, LogOut } from "lucide-react";

/** Internet Identity sign-in / sign-out control for the header. */
export default function AuthControl() {
  const {
    login,
    clear,
    isAuthenticated,
    isInitializing,
    isLoggingIn,
    isLoginError,
  } = useInternetIdentity();
  const queryClient = useQueryClient();

  const handleClick = () => {
    if (isAuthenticated) {
      void queryClient.cancelQueries();
      queryClient.clear();
      clear();
    } else {
      login();
    }
  };

  let label = isAuthenticated ? "Sign out" : "Sign in with Internet Identity";
  if (isInitializing) label = "Loading…";
  else if (isLoggingIn) label = "Signing in…";

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        data-ocid="auth.button"
        onClick={handleClick}
        disabled={isInitializing || isLoggingIn}
        className={
          isAuthenticated
            ? "transition-smooth inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-secondary px-3 text-sm font-medium text-secondary-foreground hover:bg-secondary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
            : "transition-smooth inline-flex min-h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        }
      >
        {isAuthenticated ? (
          <LogOut className="size-4" aria-hidden />
        ) : (
          <Fingerprint className="size-4" aria-hidden />
        )}
        <span className="hidden sm:inline">{label}</span>
        <span className="sm:hidden">
          {isAuthenticated ? "Sign out" : "Sign in"}
        </span>
      </button>
      {isLoginError && (
        <p
          role="alert"
          data-ocid="auth.error_state"
          className="text-xs text-destructive"
        >
          Sign-in did not complete. Try again.
        </p>
      )}
    </div>
  );
}
