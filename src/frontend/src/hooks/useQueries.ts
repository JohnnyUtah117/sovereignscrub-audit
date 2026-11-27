import {
  type ApiError,
  type AuditCertificate,
  Tier,
  type TreasuryEntry,
  type UserAccount,
  createActor,
} from "@/backend";
import { useActor, useInternetIdentity } from "@caffeineai/core-infrastructure";
import type { Principal } from "@icp-sdk/core/principal";
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";

/* ------------------------------------------------------------------ */
/* Errors and helpers                                                  */
/* ------------------------------------------------------------------ */

/** Thrown by hooks when the canister answers with an `err` ApiError. */
export class ApiRequestError extends Error {
  readonly apiError: ApiError;
  constructor(apiError: ApiError) {
    super(apiErrorMessage(apiError));
    this.name = "ApiRequestError";
    this.apiError = apiError;
  }
}

function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "__kind__" in value &&
    typeof (value as { __kind__: unknown }).__kind__ === "string"
  );
}

/** Convert an ApiError variant (or any thrown value) into a human readable message. */
export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (isApiError(error)) {
    switch (error.__kind__) {
      case "Unauthorized":
        return "You are not authorised to perform this action. Sign in or use an account with the required role.";
      case "InsufficientCredits":
        return "Not enough credits. Top up your balance to commit more audit certificates.";
      case "NotFound":
        return "No matching record was found.";
      case "InvalidInput":
        return `Invalid input: ${error.InvalidInput}`;
      case "OutcallFailed":
        return `The external request failed: ${error.OutcallFailed}`;
    }
  }
  if (error instanceof Error) {
    if (isSessionExpiredError(error)) {
      return "Your session is no longer valid. Sign in again to continue.";
    }
    if (/unauthori[sz]ed/i.test(error.message)) {
      return "You are not authorised to perform this action.";
    }
    return error.message || "Something went wrong. Please try again.";
  }
  return "Something went wrong. Please try again.";
}

/** True when a failed call indicates the signed-in identity/delegation is no longer valid. */
export function isSessionExpiredError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return /(delegation|invalid signature|signature verification|ingress expiry|identity.*(expired|invalid)|session.*expired)/i.test(
    message,
  );
}

/** Enterprise Pro: Pro tier, or any positive credit balance. */
export function isEnterprisePro(
  account: Pick<UserAccount, "tier" | "creditsBalance"> | null | undefined,
): boolean {
  if (!account) return false;
  return account.tier === Tier.Pro || account.creditsBalance > 0n;
}

/** Shorten a principal text to `abcde…xyz`. */
export function shortPrincipal(text: string): string {
  return text.length <= 14 ? text : `${text.slice(0, 5)}…${text.slice(-4)}`;
}

/** Convert backend nanosecond timestamps into a Date, or null when invalid. */
export function timestampToDate(timestamp: bigint): Date | null {
  const date = new Date(Number(timestamp / 1_000_000n));
  return Number.isNaN(date.getTime()) ? null : date;
}

type ApiResult<T> =
  | { __kind__: "ok"; ok: T }
  | { __kind__: "err"; err: ApiError };

function unwrap<T>(result: ApiResult<T>): T {
  if (result.__kind__ === "err") throw new ApiRequestError(result.err);
  return result.ok;
}

function useCaller() {
  const { identity, isAuthenticated } = useInternetIdentity();
  const principal =
    identity && !identity.getPrincipal().isAnonymous()
      ? identity.getPrincipal().toText()
      : null;
  return { isAuthenticated: isAuthenticated && principal !== null, principal };
}

function useBackend() {
  const { actor, isFetching } = useActor(createActor);
  return { actor, ready: !!actor && !isFetching };
}

function invalidateLedger(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ["account"] });
  void queryClient.invalidateQueries({ queryKey: ["certificates"] });
}

/* ------------------------------------------------------------------ */
/* Session expiry                                                      */
/* ------------------------------------------------------------------ */

/** Watches every query and mutation for an invalid-identity failure. */
export function useSessionExpired() {
  const queryClient = useQueryClient();
  const { loginStatus } = useInternetIdentity();
  const { principal } = useCaller();
  const [flagged, setFlagged] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the identity changes
  useEffect(() => {
    setFlagged(false);
  }, [principal]);

  useEffect(() => {
    const unsubQueries = queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type === "updated" &&
        event.action.type === "error" &&
        isSessionExpiredError(event.action.error)
      ) {
        setFlagged(true);
      }
    });
    const unsubMutations = queryClient.getMutationCache().subscribe((event) => {
      if (
        event.type === "updated" &&
        event.action.type === "error" &&
        isSessionExpiredError(event.action.error)
      ) {
        setFlagged(true);
      }
    });
    return () => {
      unsubQueries();
      unsubMutations();
    };
  }, [queryClient]);

  const dismiss = useCallback(() => setFlagged(false), []);
  return { expired: flagged || loginStatus === "expired", dismiss };
}

/* ------------------------------------------------------------------ */
/* Account and role                                                    */
/* ------------------------------------------------------------------ */

export function useMyAccount() {
  const { actor, ready } = useBackend();
  const { isAuthenticated, principal } = useCaller();
  return useQuery<UserAccount>({
    queryKey: ["account", principal],
    queryFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.getMyAccount());
    },
    enabled: ready && isAuthenticated,
    retry: false,
  });
}

export function useIsCallerAdmin() {
  const { actor, ready } = useBackend();
  const { isAuthenticated, principal } = useCaller();
  return useQuery<boolean>({
    queryKey: ["isAdmin", principal],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isCallerAdmin();
    },
    enabled: ready && isAuthenticated,
    retry: false,
  });
}

/* ------------------------------------------------------------------ */
/* Certificates and verification                                        */
/* ------------------------------------------------------------------ */

export interface CommitCertificateInput {
  preHash: string;
  postHash: string;
  cid: string;
  category: string;
  tags: string[];
  epsilon: number | null;
  releaseTime: bigint;
}

export function useCommitAuditCertificate() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<AuditCertificate, Error, CommitCertificateInput>({
    mutationFn: async (input) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(
        await actor.commitAuditCertificate(
          input.preHash,
          input.postHash,
          input.cid,
          input.category,
          input.tags,
          input.epsilon,
          input.releaseTime,
        ),
      );
    },
    onSuccess: () => {
      invalidateLedger(queryClient);
    },
  });
}

/** Public lookup by post-scrub hash, pre-scrub hash or CID. Idle until a query is given. */
export function useVerifyByHashOrCid(queryHash: string) {
  const { actor, ready } = useBackend();
  const trimmed = queryHash.trim();
  return useQuery<AuditCertificate | null>({
    queryKey: ["verify", trimmed],
    queryFn: async () => {
      if (!actor) return null;
      return actor.verifyByHashOrCid(trimmed);
    },
    enabled: ready && trimmed.length > 0,
    retry: false,
  });
}

export function useUserCertificates(page: number, pageSize: number) {
  const { actor, ready } = useBackend();
  const { isAuthenticated, principal } = useCaller();
  return useQuery({
    queryKey: ["certificates", principal, page, pageSize],
    queryFn: async () => {
      if (!actor) return { items: [] as AuditCertificate[], total: 0n };
      return actor.getUserCertificates(BigInt(page), BigInt(pageSize));
    },
    enabled: ready && isAuthenticated,
    retry: false,
  });
}

export function useVerifyFilecoinPdpProof() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<boolean, Error, { certId: string; pdpApiUrl: string }>({
    mutationFn: async ({ certId, pdpApiUrl }) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.verifyFilecoinPdpProof(certId, pdpApiUrl));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["certificates"] });
      void queryClient.invalidateQueries({ queryKey: ["verify"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export function useSystemTelemetry(enabled = true) {
  const { actor, ready } = useBackend();
  const { isAuthenticated, principal } = useCaller();
  return useQuery({
    queryKey: ["telemetry", principal],
    queryFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.getSystemTelemetry();
    },
    enabled: ready && isAuthenticated && enabled,
    retry: false,
  });
}

export function useListPdpEndpoints(enabled = true) {
  const { actor, ready } = useBackend();
  const { isAuthenticated, principal } = useCaller();
  return useQuery<string[]>({
    queryKey: ["pdpEndpoints", principal],
    queryFn: async () => {
      if (!actor) return [];
      return unwrap(await actor.listPdpEndpoints());
    },
    enabled: ready && isAuthenticated && enabled,
    retry: false,
  });
}

export function useAddPdpEndpoint() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<null, Error, string>({
    mutationFn: async (url) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.addPdpEndpoint(url));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["pdpEndpoints"] });
    },
  });
}

export function useRemovePdpEndpoint() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<null, Error, string>({
    mutationFn: async (url) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.removePdpEndpoint(url));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["pdpEndpoints"] });
    },
  });
}

export function useListFacilitators(enabled = true) {
  const { actor, ready } = useBackend();
  const { isAuthenticated, principal } = useCaller();
  return useQuery<Principal[]>({
    queryKey: ["facilitators", principal],
    queryFn: async () => {
      if (!actor) return [];
      return unwrap(await actor.listFacilitators());
    },
    enabled: ready && isAuthenticated && enabled,
    retry: false,
  });
}

export function useAuthorizeFacilitator() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<null, Error, Principal>({
    mutationFn: async (facilitator) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.authorizeFacilitator(facilitator));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["facilitators"] });
    },
  });
}

export function useRevokeFacilitator() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<null, Error, Principal>({
    mutationFn: async (facilitator) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.revokeFacilitator(facilitator));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["facilitators"] });
    },
  });
}

export function useSetUserTier() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<UserAccount, Error, { user: Principal; tier: Tier }>({
    mutationFn: async ({ user, tier }) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(await actor.setUserTier(user, tier));
    },
    onSuccess: () => {
      invalidateLedger(queryClient);
    },
  });
}

export function useRecordTreasuryWithdrawal() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<
    TreasuryEntry,
    Error,
    { amount: bigint; destination: string; memo: string }
  >({
    mutationFn: async ({ amount, destination, memo }) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(
        await actor.recordTreasuryWithdrawal(amount, destination, memo),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["telemetry"] });
    },
  });
}

export function useRecordX402Payment() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<
    UserAccount,
    Error,
    { txReference: string; creditsPurchased: bigint }
  >({
    mutationFn: async ({ txReference, creditsPurchased }) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(
        await actor.recordX402Payment(txReference, creditsPurchased),
      );
    },
    onSuccess: () => {
      invalidateLedger(queryClient);
    },
  });
}

export function useRecordX402PaymentFor() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation<
    UserAccount,
    Error,
    { target: Principal; txReference: string; creditsPurchased: bigint }
  >({
    mutationFn: async ({ target, txReference, creditsPurchased }) => {
      if (!actor) throw new Error("Backend is not ready");
      return unwrap(
        await actor.recordX402PaymentFor(target, txReference, creditsPurchased),
      );
    },
    onSuccess: () => {
      invalidateLedger(queryClient);
    },
  });
}
