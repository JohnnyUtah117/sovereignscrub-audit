import { Tier } from "@/backend";
import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  apiErrorMessage,
  useRecordX402PaymentFor,
  useSetUserTier,
} from "@/hooks/useQueries";
import { Coins, Loader2, ReceiptText, UserCog } from "lucide-react";
import { type FormEvent, useState } from "react";
import {
  AdminPanel,
  FieldError,
  SuccessNote,
  parsePositiveNat,
  parsePrincipalText,
} from "./AdminPanel";

function CreditForm() {
  const record = useRecordX402PaymentFor();
  const [target, setTarget] = useState("");
  const [reference, setReference] = useState("");
  const [credits, setCredits] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    record.reset();
    const next: Record<string, string> = {};
    const parsedTarget = parsePrincipalText(target);
    if ("error" in parsedTarget) next.target = parsedTarget.error;
    const ref = reference.trim();
    if (!ref) next.reference = "Enter the transaction reference.";
    const parsedCredits = parsePositiveNat(credits, "credits purchased");
    if ("error" in parsedCredits) next.credits = parsedCredits.error;
    setErrors(next);
    if ("error" in parsedTarget || !ref || "error" in parsedCredits) return;

    record.mutate(
      {
        target: parsedTarget.principal,
        txReference: ref,
        creditsPurchased: parsedCredits.value,
      },
      {
        onSuccess: (account) => {
          setReference("");
          setCredits("");
          setNotice(
            `Recorded ${parsedCredits.value.toLocaleString()} credits. New balance: ${account.creditsBalance.toLocaleString()}.`,
          );
        },
      },
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      data-ocid="admin.credits.form"
      className="space-y-3 rounded-md border bg-background p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <ReceiptText className="size-4 text-accent" aria-hidden />
        Record x402 payment
      </h3>
      <div>
        <Label htmlFor="admin-credit-target">Target principal</Label>
        <Input
          id="admin-credit-target"
          data-ocid="admin.credits.target_input"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={errors.target ? true : undefined}
          className="mt-1 font-mono text-sm"
        />
        {errors.target && (
          <FieldError
            message={errors.target}
            ocid="admin.credits.target_error"
          />
        )}
      </div>
      <div>
        <Label htmlFor="admin-credit-ref">Transaction reference</Label>
        <Input
          id="admin-credit-ref"
          data-ocid="admin.credits.reference_input"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={errors.reference ? true : undefined}
          className="mt-1 font-mono text-sm"
        />
        {errors.reference && (
          <FieldError
            message={errors.reference}
            ocid="admin.credits.reference_error"
          />
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          Each reference can be recorded only once.
        </p>
      </div>
      <div>
        <Label htmlFor="admin-credit-amount">Credits purchased</Label>
        <Input
          id="admin-credit-amount"
          data-ocid="admin.credits.amount_input"
          value={credits}
          onChange={(e) => setCredits(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={errors.credits ? true : undefined}
          className="mt-1 font-mono text-sm"
        />
        {errors.credits && (
          <FieldError
            message={errors.credits}
            ocid="admin.credits.amount_error"
          />
        )}
      </div>
      {record.isError && (
        <ErrorBanner
          data-ocid="admin.credits.error_state"
          message={apiErrorMessage(record.error)}
          onDismiss={() => record.reset()}
        />
      )}
      {notice && (
        <SuccessNote ocid="admin.credits.success_state" message={notice} />
      )}
      <Button
        type="submit"
        data-ocid="admin.credits.submit_button"
        disabled={record.isPending}
        className="min-h-10 w-full rounded-md sm:w-auto"
      >
        {record.isPending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Coins className="size-4" aria-hidden />
        )}
        Record payment
      </Button>
    </form>
  );
}

function TierForm() {
  const setTier = useSetUserTier();
  const [target, setTarget] = useState("");
  const [tier, setTierValue] = useState<Tier>(Tier.Pro);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    setTier.reset();
    const parsed = parsePrincipalText(target);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setTier.mutate(
      { user: parsed.principal, tier },
      {
        onSuccess: (account) =>
          setNotice(`Tier is now ${account.tier} for this account.`),
      },
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      data-ocid="admin.tier.form"
      className="space-y-3 rounded-md border bg-background p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <UserCog className="size-4 text-accent" aria-hidden />
        Set user tier
      </h3>
      <div>
        <Label htmlFor="admin-tier-target">User principal</Label>
        <Input
          id="admin-tier-target"
          data-ocid="admin.tier.target_input"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          className="mt-1 font-mono text-sm"
        />
        {error && <FieldError message={error} ocid="admin.tier.target_error" />}
      </div>
      <div>
        <Label htmlFor="admin-tier-select">Tier</Label>
        <Select value={tier} onValueChange={(v) => setTierValue(v as Tier)}>
          <SelectTrigger
            id="admin-tier-select"
            data-ocid="admin.tier.select"
            className="mt-1 min-h-10"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={Tier.Free}>Free</SelectItem>
            <SelectItem value={Tier.Pro}>Pro</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {setTier.isError && (
        <ErrorBanner
          data-ocid="admin.tier.error_state"
          message={apiErrorMessage(setTier.error)}
          onDismiss={() => setTier.reset()}
        />
      )}
      {notice && (
        <SuccessNote ocid="admin.tier.success_state" message={notice} />
      )}
      <Button
        type="submit"
        data-ocid="admin.tier.submit_button"
        disabled={setTier.isPending}
        className="min-h-10 w-full rounded-md sm:w-auto"
      >
        {setTier.isPending && (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        )}
        Set tier
      </Button>
    </form>
  );
}

export function CreditsTierPanel() {
  return (
    <AdminPanel
      ocid="admin.credits.panel"
      icon={Coins}
      title="Credits and tiers"
      description="Credit a user for a verified x402 payment, or change their tier."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <CreditForm />
        <TierForm />
      </div>
    </AdminPanel>
  );
}
