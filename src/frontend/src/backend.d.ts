import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export type ApiError = {
    __kind__: "OutcallFailed";
    OutcallFailed: string;
} | {
    __kind__: "InvalidInput";
    InvalidInput: string;
} | {
    __kind__: "InsufficientCredits";
    InsufficientCredits: null;
} | {
    __kind__: "NotFound";
    NotFound: null;
} | {
    __kind__: "Unauthorized";
    Unauthorized: null;
};
export interface AuditCertificate {
    id: string;
    scheduledReleaseTime: bigint;
    osdpEpsilon?: number;
    owner: Principal;
    createdAt: Timestamp;
    preScrubHash: string;
    postScrubHash: string;
    strippedTags: Array<string>;
    pdpVerified: boolean;
    pdpLastChecked?: Timestamp;
    ipfsCid: string;
    fileCategory: string;
}
export interface Cell {
    value: Value;
    name: string;
}
export interface CertificatePage {
    total: bigint;
    items: Array<AuditCertificate>;
}
export type Error_ = {
    __kind__: "FrontendOriginsNotConfigured";
    FrontendOriginsNotConfigured: null;
} | {
    __kind__: "MixedSsoSources";
    MixedSsoSources: {
        otherKeys: Array<string>;
        ssoKeys: Array<string>;
    };
} | {
    __kind__: "Stale";
    Stale: {
        ageNs: bigint;
    };
} | {
    __kind__: "MalformedCandid";
    MalformedCandid: null;
} | {
    __kind__: "AmbiguousAttribute";
    AmbiguousAttribute: {
        field: string;
        sources: Array<string>;
    };
} | {
    __kind__: "NoAttributes";
    NoAttributes: null;
} | {
    __kind__: "UnknownNonce";
    UnknownNonce: null;
} | {
    __kind__: "UntrustedSsoSource";
    UntrustedSsoSource: {
        domain: string;
    };
} | {
    __kind__: "MissingField";
    MissingField: string;
} | {
    __kind__: "FrontendOriginMismatch";
    FrontendOriginMismatch: {
        got: string;
        expected: Array<string>;
    };
};
export interface HttpHeader {
    value: string;
    name: string;
}
export interface HttpRequestResult {
    status: bigint;
    body: Uint8Array;
    headers: Array<HttpHeader>;
}
export type Result = {
    __kind__: "ok";
    ok: boolean;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_1 = {
    __kind__: "ok";
    ok: UserAccount;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_2 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_3 = {
    __kind__: "ok";
    ok: TreasuryEntry;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_4 = {
    __kind__: "ok";
    ok: Array<string>;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_5 = {
    __kind__: "ok";
    ok: Array<Principal>;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_6 = {
    __kind__: "ok";
    ok: AuditCertificate;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_7 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: Error_;
};
export interface Result__1 {
    hasMore: boolean;
    rows: Array<Array<Cell>>;
}
export interface SystemTelemetry {
    cycleBalance: bigint;
    totalCertificates: bigint;
}
export type Timestamp = bigint;
export interface TransformationInput {
    context: Uint8Array;
    response: HttpRequestResult;
}
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<HttpHeader>;
}
export interface TreasuryEntry {
    id: bigint;
    destination: string;
    memo: string;
    createdAt: Timestamp;
    recordedBy: Principal;
    amount: bigint;
}
export interface UserAccount {
    principal: Principal;
    totalAudits: bigint;
    createdAt: Timestamp;
    tier: Tier;
    creditsBalance: bigint;
}
export type Value = {
    __kind__: "int";
    int: bigint;
} | {
    __kind__: "nat";
    nat: bigint;
} | {
    __kind__: "float";
    float: number;
} | {
    __kind__: "bool";
    bool: boolean;
} | {
    __kind__: "null";
    null: null;
} | {
    __kind__: "text";
    text: string;
};
export enum Tier {
    Pro = "Pro",
    Free = "Free"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    /**
     * / Admin only. Only https:// URLs are accepted.
     */
    addPdpEndpoint(url: string): Promise<Result_2>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    authorizeFacilitator(facilitator: Principal): Promise<Result_2>;
    /**
     * / Authenticated callers only. Deducts 1 credit (Pro accounts are free). A duplicate postHash returns the existing certificate.
     */
    commitAuditCertificate(preHash: string, postHash: string, cid: string, category: string, tags: Array<string>, epsilon: number | null, releaseTime: bigint): Promise<Result_6>;
    execute(qJson: string): Promise<Result__1>;
    getApiDoc(): Promise<string>;
    getCallerUserRole(): Promise<UserRole>;
    /**
     * / Creates a Free account with 5 starting credits on first signed-in use.
     */
    getMyAccount(): Promise<Result_1>;
    /**
     * / Admin only.
     */
    getSystemTelemetry(): Promise<SystemTelemetry>;
    /**
     * / The caller's own certificates only.
     */
    getUserCertificates(page: bigint, pageSize: bigint): Promise<CertificatePage>;
    isCallerAdmin(): Promise<boolean>;
    listFacilitators(): Promise<Result_5>;
    listPdpEndpoints(): Promise<Result_4>;
    /**
     * / Bookkeeping only: records an Admin treasury withdrawal in the log; it does not move funds.
     */
    recordTreasuryWithdrawal(amount: bigint, destination: string, memo: string): Promise<Result_3>;
    /**
     * / Admin or authorised facilitator only. Rejects a reused txReference. Credits the caller's own account.
     */
    recordX402Payment(txReference: string, creditsPurchased: bigint): Promise<Result_1>;
    /**
     * / Admin or authorised facilitator only. Rejects a reused txReference. Credits the target user's account.
     */
    recordX402PaymentFor(target: Principal, txReference: string, creditsPurchased: bigint): Promise<Result_1>;
    removePdpEndpoint(url: string): Promise<Result_2>;
    revokeFacilitator(facilitator: Principal): Promise<Result_2>;
    schema(): Promise<string>;
    setUserTier(user: Principal, tier: Tier): Promise<Result_1>;
    /**
     * / Callback for HTTPS outcalls; strips non-deterministic headers.
     */
    transform(input: TransformationInput): Promise<TransformationOutput>;
    /**
     * / Public. Matches post-scrub hash, pre-scrub hash or IPFS CID.
     */
    verifyByHashOrCid(queryHash: string): Promise<AuditCertificate | null>;
    /**
     * / HTTPS outcall (max_response_bytes 2048, transform wired from main.mo). Owner only, allow-listed URLs only.
     */
    verifyFilecoinPdpProof(certId: string, pdpApiUrl: string): Promise<Result>;
}
