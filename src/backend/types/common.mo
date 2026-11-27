module {
  /// Nanoseconds since the Unix epoch, as returned by Time.now().
  public type Timestamp = Int;

  public type Tier = { #Free; #Pro };

  public type AuditCertificate = {
    id : Text;
    owner : Principal;
    preScrubHash : Text;
    postScrubHash : Text;
    ipfsCid : Text;
    fileCategory : Text;
    strippedTags : [Text];
    osdpEpsilon : ?Float;
    scheduledReleaseTime : Int;
    createdAt : Timestamp;
    pdpVerified : Bool;
    pdpLastChecked : ?Timestamp;
  };

  public type UserAccount = {
    principal : Principal;
    tier : Tier;
    creditsBalance : Nat;
    totalAudits : Nat;
    createdAt : Timestamp;
  };

  public type ApiError = {
    #Unauthorized;
    #InsufficientCredits;
    #NotFound;
    #InvalidInput : Text;
    #OutcallFailed : Text;
  };

  public type CertificatePage = {
    items : [AuditCertificate];
    total : Nat;
  };

  public type SystemTelemetry = {
    totalCertificates : Nat;
    cycleBalance : Nat;
  };

  public type TreasuryEntry = {
    id : Nat;
    amount : Nat;
    destination : Text;
    memo : Text;
    recordedBy : Principal;
    createdAt : Timestamp;
  };

  /// Mutable counters shared by reference with mixins.
  public type Counters = { var nextCertId : Nat; var nextTreasuryId : Nat };
};
