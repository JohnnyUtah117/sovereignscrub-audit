import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  apiErrorMessage,
  timestampToDate,
  useRecordTreasuryWithdrawal,
} from "@/hooks/useQueries";
import { Landmark, Loader2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import {
  AdminPanel,
  FieldError,
  SuccessNote,
  parsePositiveNat,
} from "./AdminPanel";

export function TreasuryPanel() {
  const withdraw = useRecordTreasuryWithdrawal();
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState("");
  const [memo, setMemo] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    withdraw.reset();
    const next: Record<string, string> = {};
    const parsedAmount = parsePositiveNat(amount, "an amount");
    if ("error" in parsedAmount) next.amount = parsedAmount.error;
    const dest = destination.trim();
    if (!dest) next.destination = "Enter the destination account or address.";
    setErrors(next);
    if ("error" in parsedAmount || !dest) return;

    withdraw.mutate(
      { amount: parsedAmount.value, destination: dest, memo: memo.trim() },
      {
        onSuccess: (entry) => {
          setAmount("");
          setDestination("");
          setMemo("");
          const when = timestampToDate(entry.createdAt);
          setNotice(
            `Withdrawal #${entry.id.toString()} recorded: ${entry.amount.toLocaleString()} to ${entry.destination}${when ? ` at ${when.toLocaleString()}` : ""}.`,
          );
        },
      },
    );
  }

  return (
    <AdminPanel
      ocid="admin.treasury.panel"
      icon={Landmark}
      title="Treasury withdrawal record"
      description="Log a withdrawal made from the treasury. This writes a ledger entry only; it does not move funds."
    >
      <form
        onSubmit={onSubmit}
        noValidate
        data-ocid="admin.treasury.form"
        className="space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label htmlFor="admin-treasury-amount">Amount</Label>
            <Input
              id="admin-treasury-amount"
              data-ocid="admin.treasury.amount_input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={errors.amount ? true : undefined}
              className="mt-1 font-mono text-sm"
            />
            {errors.amount && (
              <FieldError
                message={errors.amount}
                ocid="admin.treasury.amount_error"
              />
            )}
          </div>
          <div>
            <Label htmlFor="admin-treasury-destination">Destination</Label>
            <Input
              id="admin-treasury-destination"
              data-ocid="admin.treasury.destination_input"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errors.destination ? true : undefined}
              className="mt-1 font-mono text-sm"
            />
            {errors.destination && (
              <FieldError
                message={errors.destination}
                ocid="admin.treasury.destination_error"
              />
            )}
          </div>
        </div>
        <div>
          <Label htmlFor="admin-treasury-memo">Memo</Label>
          <Textarea
            id="admin-treasury-memo"
            data-ocid="admin.treasury.memo_textarea"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            rows={2}
            className="mt-1"
          />
        </div>
        {withdraw.isError && (
          <ErrorBanner
            data-ocid="admin.treasury.error_state"
            message={apiErrorMessage(withdraw.error)}
            onDismiss={() => withdraw.reset()}
          />
        )}
        {notice && (
          <SuccessNote ocid="admin.treasury.success_state" message={notice} />
        )}
        <Button
          type="submit"
          data-ocid="admin.treasury.submit_button"
          disabled={withdraw.isPending}
          className="min-h-10 w-full rounded-md sm:w-auto"
        >
          {withdraw.isPending && (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          )}
          Record withdrawal
        </Button>
      </form>
    </AdminPanel>
  );
}
