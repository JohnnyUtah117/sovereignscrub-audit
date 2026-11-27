import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiErrorMessage,
  useAuthorizeFacilitator,
  useListFacilitators,
  useRevokeFacilitator,
} from "@/hooks/useQueries";
import { Loader2, ShieldPlus, UserMinus, UserPlus, Users } from "lucide-react";
import { type FormEvent, useState } from "react";
import {
  AdminPanel,
  FieldError,
  SuccessNote,
  parsePrincipalText,
} from "./AdminPanel";

export function FacilitatorsPanel() {
  const facilitators = useListFacilitators();
  const authorize = useAuthorizeFacilitator();
  const revoke = useRevokeFacilitator();
  const [value, setValue] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const list = facilitators.data ?? [];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    authorize.reset();
    const parsed = parsePrincipalText(value);
    if ("error" in parsed) {
      setFieldError(parsed.error);
      return;
    }
    setFieldError(null);
    const text = parsed.principal.toText();
    authorize.mutate(parsed.principal, {
      onSuccess: () => {
        setValue("");
        setNotice(`Facilitator authorised: ${text}`);
      },
    });
  }

  function onRevoke(text: string, index: number) {
    setNotice(null);
    revoke.reset();
    const principal = list[index];
    if (!principal) return;
    revoke.mutate(principal, {
      onSuccess: () => setNotice(`Facilitator revoked: ${text}`),
    });
  }

  return (
    <AdminPanel
      ocid="admin.facilitators.panel"
      icon={ShieldPlus}
      title="Facilitators"
      description="Principals trusted to record x402 payments on behalf of users."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-2">
        <Label htmlFor="admin-facilitator-principal">Principal</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="min-w-0 flex-1">
            <Input
              id="admin-facilitator-principal"
              data-ocid="admin.facilitators.input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="aaaaa-aa…"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={
                fieldError ? "admin.facilitators.field_error-msg" : undefined
              }
              className="font-mono text-sm"
            />
            {fieldError && (
              <FieldError
                message={fieldError}
                ocid="admin.facilitators.field_error"
              />
            )}
          </div>
          <Button
            type="submit"
            data-ocid="admin.facilitators.submit_button"
            disabled={authorize.isPending}
            className="min-h-10 rounded-md"
          >
            {authorize.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <UserPlus className="size-4" aria-hidden />
            )}
            Authorise facilitator
          </Button>
        </div>
      </form>

      <div className="mt-3 space-y-2" aria-live="polite">
        {authorize.isError && (
          <ErrorBanner
            data-ocid="admin.facilitators.authorize_error_state"
            message={apiErrorMessage(authorize.error)}
            onDismiss={() => authorize.reset()}
          />
        )}
        {revoke.isError && (
          <ErrorBanner
            data-ocid="admin.facilitators.revoke_error_state"
            message={apiErrorMessage(revoke.error)}
            onDismiss={() => revoke.reset()}
          />
        )}
        {notice && (
          <SuccessNote
            ocid="admin.facilitators.success_state"
            message={notice}
          />
        )}
      </div>

      <div className="mt-4">
        {facilitators.isLoading ? (
          <div
            data-ocid="admin.facilitators.loading_state"
            className="space-y-2"
          >
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : facilitators.isError ? (
          <ErrorBanner
            data-ocid="admin.facilitators.error_state"
            title="Could not load facilitators"
            message={apiErrorMessage(facilitators.error)}
            action={{
              label: "Retry",
              onClick: () => void facilitators.refetch(),
              disabled: facilitators.isFetching,
            }}
          />
        ) : list.length === 0 ? (
          <div
            data-ocid="admin.facilitators.empty_state"
            className="rounded-md border border-dashed bg-background p-6 text-center"
          >
            <Users
              className="mx-auto size-6 text-muted-foreground"
              aria-hidden
            />
            <p className="mt-2 font-medium">No facilitators authorised</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Only the admin can record payments until a facilitator is added.
            </p>
          </div>
        ) : (
          <ul data-ocid="admin.facilitators.list" className="space-y-2">
            {list.map((principal, index) => {
              const text = principal.toText();
              return (
                <li
                  key={text}
                  data-ocid={`admin.facilitators.item.${index + 1}`}
                  className="flex items-center gap-3 rounded-md border bg-background px-3 py-2"
                >
                  <span className="hash-text min-w-0 flex-1">{text}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    data-ocid={`admin.facilitators.delete_button.${index + 1}`}
                    aria-label={`Revoke facilitator ${text}`}
                    disabled={revoke.isPending}
                    onClick={() => onRevoke(text, index)}
                    className="min-h-10 shrink-0 rounded-md text-destructive hover:text-destructive"
                  >
                    {revoke.isPending && revoke.variables?.toText() === text ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <UserMinus className="size-4" aria-hidden />
                    )}
                    <span className="hidden sm:inline">Revoke</span>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AdminPanel>
  );
}
