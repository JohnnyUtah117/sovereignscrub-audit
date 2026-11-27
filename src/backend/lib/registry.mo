import Map "mo:core/Map";
import Set "mo:core/Set";
import Result "mo:core/Result";
import Runtime "mo:core/Runtime";
import Cycles "mo:core/Cycles";
import Int "mo:core/Int";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Types "../types/common";

module {
  type Res<T> = Result.Result<T, Types.ApiError>;

  public let startingCredits : Nat = 5;
  public let maxTags : Nat = 50;
  public let maxFieldLength : Nat = 512;
  public let maxUrlLength : Nat = 1024;
  public let maxPageSize : Nat = 100;
  public let defaultPageSize : Nat = 10;
  public let pdpMaxResponseBytes : Nat64 = 2048;

  // ---------- helpers ----------

  func isSpace(c : Char) : Bool = c.isWhitespace();

  /// Trims surrounding whitespace.
  public func clean(t : Text) : Text = t.trim(#predicate isSpace);

  /// True only for a registered principal holding the admin role. Never traps.
  public func isAdmin(state : AccessControl.AccessControlState, caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    switch (state.userRoles.get(caller)) {
      case (?#admin) { true };
      case _ { false };
    };
  };

  /// Admin or an Admin-authorised facilitator.
  public func isPrivileged(
    state : AccessControl.AccessControlState,
    facilitators : Set.Set<Principal>,
    caller : Principal,
  ) : Bool {
    if (caller.isAnonymous()) { return false };
    isAdmin(state, caller) or facilitators.contains(caller);
  };

  public func getOrCreateAccount(
    accounts : Map.Map<Principal, Types.UserAccount>,
    user : Principal,
  ) : Types.UserAccount {
    switch (accounts.get(user)) {
      case (?existing) { existing };
      case null {
        let created : Types.UserAccount = {
          principal = user;
          tier = #Free;
          creditsBalance = startingCredits;
          totalAudits = 0;
          createdAt = Time.now();
        };
        accounts.add(user, created);
        created;
      };
    };
  };

  func tooLong(t : Text) : Bool = t.size() > maxFieldLength;

  func isAlnum(t : Text) : Bool {
    t.toArray().all(func c = c.isAlphabetic() or c.isDigit());
  };

  func findByPostHash(
    certificates : Map.Map<Text, Types.AuditCertificate>,
    postKey : Text,
  ) : ?Types.AuditCertificate {
    for (c in certificates.values()) {
      if (c.postScrubHash.toLower() == postKey) { return ?c };
    };
    null;
  };

  // ---------- audit certificates ----------

  public func commit(
    certificates : Map.Map<Text, Types.AuditCertificate>,
    accounts : Map.Map<Principal, Types.UserAccount>,
    counters : Types.Counters,
    caller : Principal,
    preHash : Text,
    postHash : Text,
    cid : Text,
    category : Text,
    tags : [Text],
    epsilon : ?Float,
    releaseTime : Int,
  ) : Res<Types.AuditCertificate> {
    if (caller.isAnonymous()) { return #err(#Unauthorized) };

    let pre = clean(preHash);
    let post = clean(postHash);
    let ipfsCid = clean(cid);
    let cat = clean(category);

    if (pre == "" or post == "") {
      return #err(#InvalidInput("Pre-scrub and post-scrub hashes must not be empty"));
    };
    if (ipfsCid == "") { return #err(#InvalidInput("IPFS CID must not be empty")) };
    if (cat == "") { return #err(#InvalidInput("File category must not be empty")) };
    if (tags.size() > maxTags) {
      return #err(#InvalidInput("Too many stripped tags (maximum is 50)"));
    };
    if (tooLong(pre) or tooLong(post) or tooLong(ipfsCid) or tooLong(cat) or tags.any(tooLong)) {
      return #err(#InvalidInput("A field exceeds the maximum length of 512 characters"));
    };
    if (releaseTime < 0) {
      return #err(#InvalidInput("Release time must not be negative"));
    };
    switch (epsilon) {
      case (?e) {
        if (not (e > 0.0)) {
          return #err(#InvalidInput("Epsilon must be a positive number"));
        };
      };
      case null {};
    };

    // Idempotent re-commit by the same owner: no duplicate, no deduction.
    switch (findByPostHash(certificates, post.toLower())) {
      case (?existing) {
        if (existing.owner == caller) { return #ok(existing) };
        return #err(#InvalidInput("A certificate for this post-scrub hash already exists"));
      };
      case null {};
    };

    let account = getOrCreateAccount(accounts, caller);
    let newBalance : Nat = switch (account.tier) {
      case (#Free) {
        if (account.creditsBalance == 0) { return #err(#InsufficientCredits) };
        (account.creditsBalance.toInt() - 1).toNat();
      };
      case (#Pro) { account.creditsBalance };
    };

    let id = "cert-" # counters.nextCertId.toText();
    counters.nextCertId += 1;

    let certificate : Types.AuditCertificate = {
      id;
      owner = caller;
      preScrubHash = pre;
      postScrubHash = post;
      ipfsCid;
      fileCategory = cat;
      strippedTags = tags;
      osdpEpsilon = epsilon;
      scheduledReleaseTime = releaseTime;
      createdAt = Time.now();
      pdpVerified = false;
      pdpLastChecked = null;
    };
    certificates.add(id, certificate);
    accounts.add(
      caller,
      { account with creditsBalance = newBalance; totalAudits = account.totalAudits + 1 },
    );
    #ok(certificate);
  };

  /// Matches post-scrub hash or CID first, then pre-scrub hash. The owner is
  /// only revealed to the owner; everyone else sees the anonymous principal.
  public func findByHashOrCid(
    certificates : Map.Map<Text, Types.AuditCertificate>,
    caller : Principal,
    queryHash : Text,
  ) : ?Types.AuditCertificate {
    let key = clean(queryHash).toLower();
    if (key == "" or key.size() > maxFieldLength) { return null };
    var preMatch : ?Types.AuditCertificate = null;
    for (c in certificates.values()) {
      if (c.postScrubHash.toLower() == key or c.ipfsCid.toLower() == key) {
        return ?redact(c, caller);
      };
      if (preMatch == null and c.preScrubHash.toLower() == key) { preMatch := ?c };
    };
    switch (preMatch) {
      case (?c) { ?redact(c, caller) };
      case null { null };
    };
  };

  func redact(c : Types.AuditCertificate, caller : Principal) : Types.AuditCertificate {
    if (c.owner == caller) { c } else { { c with owner = Principal.anonymous() } };
  };

  /// Zero-based pages, newest first, only the caller's certificates.
  public func pageForOwner(
    certificates : Map.Map<Text, Types.AuditCertificate>,
    caller : Principal,
    page : Nat,
    pageSize : Nat,
  ) : Types.CertificatePage {
    if (caller.isAnonymous()) { return { items = []; total = 0 } };
    let size = if (pageSize == 0) { defaultPageSize } else if (pageSize > maxPageSize) {
      maxPageSize;
    } else { pageSize };
    let mine = certificates.values().filter(func c = c.owner == caller).toArray();
    let sorted = mine.sort(
      func(a, b) {
        switch (Int.compare(b.createdAt, a.createdAt)) {
          case (#equal) {
            switch (Nat.compare(b.id.size(), a.id.size())) {
              case (#equal) { b.id.compare(a.id) };
              case other { other };
            };
          };
          case other { other };
        };
      }
    );
    let total = sorted.size();
    let start = page * size;
    if (start >= total) { return { items = []; total } };
    let end = if (start + size > total) { total } else { start + size };
    { items = sorted.sliceToArray(start.toInt(), end.toInt()); total };
  };

  public func telemetry(
    state : AccessControl.AccessControlState,
    certificates : Map.Map<Text, Types.AuditCertificate>,
    caller : Principal,
  ) : Types.SystemTelemetry {
    if (not isAdmin(state, caller)) { Runtime.trap("Unauthorized: only the Admin can read telemetry") };
    { totalCertificates = certificates.size(); cycleBalance = Cycles.balance() };
  };

  // ---------- Filecoin PDP verification ----------

  /// Interprets a verifier response body as proof status.
  func interpretProof(body : Text) : Bool {
    let compact = Text.fromIter(
      body.toLower().toIter().filter(func c = not (c.isWhitespace() or c == '\u{22}' or c == '\u{27}'))
    );
    if (compact.contains(#text "valid:false") or compact.contains(#text "verified:false")) {
      return false;
    };
    if (compact.contains(#text "valid:true") or compact.contains(#text "verified:true")) {
      return true;
    };
    let positive = compact.contains(#text "true") or compact.contains(#text "verified");
    let negative = compact.contains(#text "false") or compact.contains(#text "unverified") or compact.contains(#text "notverified");
    positive and not negative;
  };

  public func verifyPdp(
    certificates : Map.Map<Text, Types.AuditCertificate>,
    pdpAllowList : Set.Set<Text>,
    transform : OutCall.Transform,
    caller : Principal,
    certId : Text,
    pdpApiUrl : Text,
  ) : async Res<Bool> {
    if (caller.isAnonymous()) { return #err(#Unauthorized) };
    let cert = switch (certificates.get(certId)) {
      case (?c) { c };
      case null { return #err(#NotFound) };
    };
    if (cert.owner != caller) { return #err(#Unauthorized) };

    let url = clean(pdpApiUrl);
    if (pdpAllowList.size() == 0) {
      return #err(#OutcallFailed("No Filecoin PDP verifier endpoint is configured. Ask the Admin to add one."));
    };
    if (not url.startsWith(#text "https://") or url.size() > maxUrlLength) {
      return #err(#InvalidInput("The verifier URL must be an https URL"));
    };
    if (not pdpAllowList.contains(url)) {
      return #err(#InvalidInput("The verifier URL is not on the Admin allow-list"));
    };

    // An allow-listed URL may contain the {cid} placeholder, replaced by the certificate's CID.
    var requestUrl = url;
    if (url.contains(#text "{cid}")) {
      if (not isAlnum(cert.ipfsCid)) {
        return #err(#InvalidInput("The certificate CID contains characters that cannot be placed in a URL"));
      };
      requestUrl := url.replace(#text "{cid}", cert.ipfsCid);
    };

    let response = try {
      await OutCall.httpRequest({
        url = requestUrl;
        method = #get;
        headers = [{ name = "Accept"; value = "application/json, text/plain" }];
        body = null;
        maxResponseBytes = pdpMaxResponseBytes;
        transform;
      });
    } catch e {
      return #err(#OutcallFailed("HTTPS outcall failed: " # e.message()));
    };

    if (response.status < 200 or response.status >= 300) {
      return #err(#OutcallFailed("Verifier responded with HTTP status " # response.status.toText()));
    };
    let body = switch (response.body.decodeUtf8()) {
      case (?t) { t };
      case null { return #err(#OutcallFailed("Verifier response was not valid UTF-8 text")) };
    };

    let verified = interpretProof(body);
    switch (certificates.get(certId)) {
      case (?latest) {
        certificates.add(certId, { latest with pdpVerified = verified; pdpLastChecked = ?Time.now() });
      };
      case null {};
    };
    #ok(verified);
  };

  // ---------- admin ----------

  public func addEndpoint(
    state : AccessControl.AccessControlState,
    allowList : Set.Set<Text>,
    caller : Principal,
    url : Text,
  ) : Res<()> {
    if (not isAdmin(state, caller)) { return #err(#Unauthorized) };
    let clean_ = clean(url);
    if (not clean_.startsWith(#text "https://") or clean_.size() <= 8) {
      return #err(#InvalidInput("Only https URLs are accepted"));
    };
    if (clean_.size() > maxUrlLength) { return #err(#InvalidInput("URL is too long")) };
    allowList.add(clean_);
    #ok(());
  };

  public func recordPayment(
    state : AccessControl.AccessControlState,
    accounts : Map.Map<Principal, Types.UserAccount>,
    facilitators : Set.Set<Principal>,
    usedTxRefs : Set.Set<Text>,
    caller : Principal,
    target : Principal,
    txReference : Text,
    creditsPurchased : Nat,
  ) : Res<Types.UserAccount> {
    if (not isPrivileged(state, facilitators, caller)) { return #err(#Unauthorized) };
    if (target.isAnonymous()) {
      return #err(#InvalidInput("Credits cannot be assigned to the anonymous principal"));
    };
    let ref = clean(txReference);
    if (ref == "") { return #err(#InvalidInput("Transaction reference must not be empty")) };
    if (ref.size() > maxFieldLength) {
      return #err(#InvalidInput("Transaction reference is too long"));
    };
    if (creditsPurchased == 0) {
      return #err(#InvalidInput("Credits purchased must be greater than zero"));
    };
    if (usedTxRefs.contains(ref)) {
      return #err(#InvalidInput("Transaction reference has already been used"));
    };
    usedTxRefs.add(ref);
    let account = getOrCreateAccount(accounts, target);
    let updated = { account with creditsBalance = account.creditsBalance + creditsPurchased };
    accounts.add(target, updated);
    #ok(updated);
  };
};
