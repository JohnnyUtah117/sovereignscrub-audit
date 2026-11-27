import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiErrorMessage,
  useAddPdpEndpoint,
  useListPdpEndpoints,
  useRemovePdpEndpoint,
} from "@/hooks/useQueries";
import { Globe, Loader2, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { AdminPanel, FieldError, SuccessNote } from "./AdminPanel";

function validateEndpoint(raw: string, existing: string[]): string | null {
  const url = raw.trim();
  if (!url) return "Enter an endpoint URL.";
  if (!/^https:\/\//i.test(url)) return "The URL must start with https://";
  if (/\s/.test(url)) return "The URL must not contain spaces.";
  try {
    const parsed = new URL(url);
    if (!parsed.hostname) return "The URL needs a host name.";
  } catch {
    return "That is not a valid URL.";
  }
  if (existing.includes(url)) return "That endpoint is already on the list.";
  return null;
}

export function EndpointsPanel() {
  const endpoints = useListPdpEndpoints();
  const add = useAddPdpEndpoint();
  const remove = useRemovePdpEndpoint();
  const [value, setValue] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const list = endpoints.data ?? [];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    add.reset();
    const error = validateEndpoint(value, list);
    setFieldError(error);
    if (error) return;
    const url = value.trim();
    add.mutate(url, {
      onSuccess: () => {
        setValue("");
        setNotice(`Endpoint added: ${url}`);
      },
    });
  }

  function onRemove(url: string) {
    setNotice(null);
    remove.reset();
    remove.mutate(url, {
      onSuccess: () => setNotice(`Endpoint removed: ${url}`),
    });
  }

  return (
    <AdminPanel
      ocid="admin.endpoints.panel"
      icon={Globe}
      title="Filecoin endpoint allow-list"
      description={
        <>
          https PDP and RPC endpoints the canister may call. A URL may contain a{" "}
          <code className="font-mono text-accent">{"{cid}"}</code> placeholder,
          which is replaced with the certificate CID at verification time.
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-2">
        <Label htmlFor="admin-endpoint-url">Endpoint URL</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="min-w-0 flex-1">
            <Input
              id="admin-endpoint-url"
              data-ocid="admin.endpoints.input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="https://pdp.example.net/proofs/{cid}"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={
                fieldError ? "admin.endpoints.field_error-msg" : undefined
              }
              className="font-mono text-sm"
            />
            {fieldError && (
              <FieldError
                message={fieldError}
                ocid="admin.endpoints.field_error"
              />
            )}
          </div>
          <Button
            type="submit"
            data-ocid="admin.endpoints.submit_button"
            disabled={add.isPending}
            className="min-h-10 rounded-md sm:w-auto"
          >
            {add.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            Add endpoint
          </Button>
        </div>
      </form>

      <div className="mt-3 space-y-2" aria-live="polite">
        {add.isError && (
          <ErrorBanner
            data-ocid="admin.endpoints.add_error_state"
            message={apiErrorMessage(add.error)}
            onDismiss={() => add.reset()}
          />
        )}
        {remove.isError && (
          <ErrorBanner
            data-ocid="admin.endpoints.remove_error_state"
            message={apiErrorMessage(remove.error)}
            onDismiss={() => remove.reset()}
          />
        )}
        {notice && (
          <SuccessNote ocid="admin.endpoints.success_state" message={notice} />
        )}
      </div>

      <div className="mt-4">
        {endpoints.isLoading ? (
          <div data-ocid="admin.endpoints.loading_state" className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : endpoints.isError ? (
          <ErrorBanner
            data-ocid="admin.endpoints.error_state"
            title="Could not load endpoints"
            message={apiErrorMessage(endpoints.error)}
            action={{
              label: "Retry",
              onClick: () => void endpoints.refetch(),
              disabled: endpoints.isFetching,
            }}
          />
        ) : list.length === 0 ? (
          <div
            data-ocid="admin.endpoints.empty_state"
            className="rounded-md border border-dashed bg-background p-6 text-center"
          >
            <Globe
              className="mx-auto size-6 text-muted-foreground"
              aria-hidden
            />
            <p className="mt-2 font-medium">No endpoints allowed yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Filecoin verification is refused until you add at least one https
              endpoint above.
            </p>
          </div>
        ) : (
          <ul data-ocid="admin.endpoints.list" className="space-y-2">
            {list.map((url, index) => (
              <li
                key={url}
                data-ocid={`admin.endpoints.item.${index + 1}`}
                className="flex items-center gap-3 rounded-md border bg-background px-3 py-2"
              >
                <span className="hash-text min-w-0 flex-1">{url}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-ocid={`admin.endpoints.delete_button.${index + 1}`}
                  aria-label={`Remove endpoint ${url}`}
                  disabled={remove.isPending}
                  onClick={() => onRemove(url)}
                  className="min-h-10 shrink-0 rounded-md text-destructive hover:text-destructive"
                >
                  {remove.isPending && remove.variables === url ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Trash2 className="size-4" aria-hidden />
                  )}
                  <span className="hidden sm:inline">Remove</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminPanel>
  );
}
