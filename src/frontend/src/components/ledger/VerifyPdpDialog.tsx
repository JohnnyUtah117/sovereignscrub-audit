import type { AuditCertificate } from "@/backend";
import ErrorBanner from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  apiErrorMessage,
  useListPdpEndpoints,
  useVerifyFilecoinPdpProof,
} from "@/hooks/useQueries";
import { Loader2, ShieldCheck } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import CopyHash from "./CopyHash";

const CUSTOM = "__custom__";

interface VerifyPdpDialogProps {
  cert: AuditCertificate | null;
  onClose: () => void;
}

export default function VerifyPdpDialog({
  cert,
  onClose,
}: VerifyPdpDialogProps) {
  const open = cert !== null;
  const endpoints = useListPdpEndpoints(open);
  const verify = useVerifyFilecoinPdpProof();
  const { reset } = verify;
  const [choice, setChoice] = useState<string>("");
  const [typedUrl, setTypedUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<boolean | null>(null);

  const allowList = endpoints.data ?? [];
  const certId = cert?.id;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset form whenever a different certificate is opened
  useEffect(() => {
    setChoice("");
    setTypedUrl("");
    setUrlError(null);
    setOutcome(null);
    reset();
  }, [certId, reset]);

  const selected = allowList.length === 0 ? CUSTOM : choice || allowList[0];
  const usingList = selected !== CUSTOM;
  const showTyped = !usingList;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!cert) return;
    const url = (usingList ? selected : typedUrl).trim();
    if (!/^https:\/\/[^\s/]+/i.test(url)) {
      setUrlError(
        "Enter an https:// endpoint, or pick one from the Admin list.",
      );
      return;
    }
    setUrlError(null);
    setOutcome(null);
    verify.mutate(
      { certId: cert.id, pdpApiUrl: url },
      { onSuccess: (verified) => setOutcome(verified) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent data-ocid="ledger.pdp.dialog" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Verify Filecoin PDP</DialogTitle>
          <DialogDescription>
            Ask a Filecoin PDP endpoint to confirm it holds a proof of data
            possession for this certificate.
          </DialogDescription>
        </DialogHeader>

        {cert && (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <div className="space-y-1">
              <p className="label-caps">Certificate</p>
              <p className="break-all font-mono text-sm">{cert.id}</p>
              <CopyHash
                value={cert.ipfsCid}
                label="IPFS CID"
                ocid="ledger.pdp.copy_cid_button"
                edge={10}
              />
            </div>

            {allowList.length > 0 && (
              <div className="space-y-1.5">
                <label htmlFor="pdp-endpoint" className="text-sm font-medium">
                  Admin-configured endpoint
                </label>
                <Select value={selected} onValueChange={setChoice}>
                  <SelectTrigger
                    id="pdp-endpoint"
                    data-ocid="ledger.pdp.select"
                    className="w-full font-mono text-xs"
                  >
                    <SelectValue placeholder="Choose an endpoint" />
                  </SelectTrigger>
                  <SelectContent>
                    {allowList.map((url) => (
                      <SelectItem
                        key={url}
                        value={url}
                        className="font-mono text-xs"
                      >
                        {url}
                      </SelectItem>
                    ))}
                    <SelectItem value={CUSTOM}>
                      Type a different URL…
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {showTyped && (
              <div className="space-y-1.5">
                <label htmlFor="pdp-url" className="text-sm font-medium">
                  PDP endpoint URL
                </label>
                <Input
                  id="pdp-url"
                  data-ocid="ledger.pdp.input"
                  type="url"
                  value={typedUrl}
                  onChange={(e) => {
                    setTypedUrl(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  placeholder="https://pdp.example.org/proofs"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={urlError ? true : undefined}
                  className="font-mono text-sm"
                />
                {allowList.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Endpoints must be https and on the Admin allow-list.
                  </p>
                )}
              </div>
            )}

            {urlError && (
              <p
                role="alert"
                data-ocid="ledger.pdp.field_error"
                className="text-sm text-destructive"
              >
                {urlError}
              </p>
            )}

            {verify.isError && (
              <ErrorBanner
                data-ocid="ledger.pdp.error_state"
                title="Verification failed"
                message={apiErrorMessage(verify.error)}
              />
            )}

            {outcome !== null && !verify.isError && (
              <ErrorBanner
                variant={outcome ? "info" : "warning"}
                data-ocid="ledger.pdp.success_state"
                title={outcome ? "Proof verified" : "Proof not confirmed"}
                message={
                  outcome
                    ? "The endpoint confirmed a Filecoin PDP proof. The ledger badge is now Verified."
                    : "The endpoint did not confirm a proof. The ledger badge shows Unverified with the new check time."
                }
              />
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                data-ocid="ledger.pdp.cancel_button"
                onClick={onClose}
              >
                Close
              </Button>
              <Button
                type="submit"
                data-ocid="ledger.pdp.submit_button"
                disabled={verify.isPending}
                className="gap-2"
              >
                {verify.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <ShieldCheck className="size-4" aria-hidden />
                )}
                {verify.isPending ? "Verifying…" : "Verify Filecoin PDP"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
