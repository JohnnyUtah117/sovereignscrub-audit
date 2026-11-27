mixin () {
  public query func getApiDoc() : async Text {
    "# SovereignScrub & Audit backend API\n" #
    "\n" #
    "A provenance registry for documents whose metadata was scrubbed in the user's browser. Raw files never reach this canister. Only SHA-256 hashes, IPFS CIDv1 strings, stripped tag names, OSDP timing metadata and Filecoin PDP status are stored.\n" #
    "\n" #
    "## Authentication and identity\n" #
    "\n" #
    "- Anonymous callers can call `verifyByHashOrCid` only. Every state-changing method and `getMyAccount` return `#Unauthorized` for the anonymous principal.\n" #
    "- The app's frontend signs in with Internet Identity and pins an Internet Identity derivation origin, published at `/.well-known/ii-derivation-origin` when available. An agent that already holds the user's Internet Identity authorization must derive its principal against that origin (for example `icp identity link web <name> --app <host>`), otherwise it acts as a different principal than the one the frontend uses. Such a delegation acts with the user's full authority in this app until it expires.\n" #
    "- Roles: a signed-in caller is a StandardUser. The frontend treats an account as EnterprisePro when `tier` is `#Pro` or `creditsBalance > 0`. Admin is the first principal that signed in through the app frontend (the access-control initializer assigns it); later callers become users. A principal that never signed in through the frontend is unregistered.\n" #
    "- Admin-only methods return `#err(#Unauthorized)` for every other caller, including unregistered principals. `getSystemTelemetry` is a query that traps with `Unauthorized: only the Admin can read telemetry` for non-admins.\n" #
    "- `recordX402Payment` and `recordX402PaymentFor` accept the Admin or an Admin-authorised facilitator and return `#err(#Unauthorized)` otherwise.\n" #
    "\n" #
    "## Units and encodings\n" #
    "\n" #
    "- Timestamps (`createdAt`, `pdpLastChecked`, `scheduledReleaseTime`) are `Int` nanoseconds since the Unix epoch. `releaseTime` must be non-negative.\n" #
    "- Hashes are hex text; matching is case-insensitive and ignores surrounding whitespace. Text fields are trimmed and limited to 512 characters.\n" #
    "- `epsilon` is `opt float64`; when present it must be greater than 0. `tags` holds at most 50 entries.\n" #
    "- Certificate ids look like `cert-0`, `cert-1` and are unique.\n" #
    "- Pages are zero-based. `pageSize` 0 means 10; the maximum is 100.\n" #
    "- Candid optional values arrive as `[]` (null) or `[value]`.\n" #
    "\n" #
    "## Methods\n" #
    "\n" #
    "### Certificates\n" #
    "- `commitAuditCertificate(preHash, postHash, cid, category, tags, epsilon, releaseTime) -> Result<AuditCertificate, ApiError>`: update call. Requires sign-in. Rejects empty hashes, cid or category, over-long fields and more than 50 tags with `#InvalidInput`. A Free account pays 1 credit and gets `#InsufficientCredits` at 0 credits. A Pro account pays nothing. Increments `totalAudits`. Creates the account with 5 credits on first use.\n" #
    "- `verifyByHashOrCid(queryHash) -> opt AuditCertificate`: public query. Matches post-scrub hash, IPFS CID, then pre-scrub hash. The `owner` field is the anonymous principal unless the caller is the owner, so the uploader is not revealed.\n" #
    "- `getUserCertificates(page, pageSize) -> { items; total }`: query returning only the caller's certificates, newest first. Anonymous callers get an empty page.\n" #
    "- `verifyFilecoinPdpProof(certId, pdpApiUrl) -> Result<Bool, ApiError>`: update call, certificate owner only. Performs one HTTPS GET outcall, response limit 2048 bytes, response headers stripped. The URL must be an https URL that is on the Admin allow-list (exact match after trimming). If the allow-list is empty the result is `#OutcallFailed` saying no verifier endpoint is configured. A URL that is not listed gives `#InvalidInput`. An allow-listed URL may contain `{cid}`, which is replaced by the certificate CID. A 2xx reply is read as proof status: `valid:true` or `verified:true` in the body, or the word true or verified with no false marker. On a completed outcall `pdpVerified` and `pdpLastChecked` are updated. Any failed outcall returns `#OutcallFailed(message)` and leaves the certificate unchanged.\n" #
    "- `getSystemTelemetry() -> { totalCertificates; cycleBalance }`: Admin only.\n" #
    "\n" #
    "### Account and payments\n" #
    "- `getMyAccount() -> Result<UserAccount, ApiError>`: creates a Free account with 5 credits on first signed-in use.\n" #
    "- `recordX402Payment(txReference, creditsPurchased)` credits the caller. `recordX402PaymentFor(target, txReference, creditsPurchased)` credits the target, creating the account if needed. Both are limited to the Admin or an authorised facilitator, reject an empty or reused `txReference` and zero credits with `#InvalidInput`, and mark the reference as used.\n" #
    "\n" #
    "### Admin\n" #
    "`addPdpEndpoint` (https only), `removePdpEndpoint`, `listPdpEndpoints`, `authorizeFacilitator`, `revokeFacilitator`, `listFacilitators`, `setUserTier`, `recordTreasuryWithdrawal` (a bookkeeping entry, no funds move).\n" #
    "\n" #
    "## Errors\n" #
    "\n" #
    "`ApiError` is `#Unauthorized | #InsufficientCredits | #NotFound | #InvalidInput(text) | #OutcallFailed(text)`. Expected failures come back as `#err`, not traps. Only `getSystemTelemetry` traps.\n" #
    "\n" #
    "## Lifecycle, polling and retry safety\n" #
    "\n" #
    "- All calls complete in one round trip; there is nothing to poll. Re-read `getUserCertificates` after a commit to see it.\n" #
    "- `commitAuditCertificate` is idempotent per post-scrub hash: repeating it as the same owner returns the existing certificate without a second deduction. A different owner committing an existing post-scrub hash gets `#InvalidInput`.\n" #
    "- `recordX402Payment` and `recordX402PaymentFor` are idempotent through `txReference`: a retry with the same reference fails with `#InvalidInput` and never credits twice.\n" #
    "- `verifyFilecoinPdpProof` is safe to repeat; each call makes one outcall and spends canister cycles, so do not poll it in a tight loop.\n" #
    "- Data is kept in stable memory and survives upgrades."
  };
};
