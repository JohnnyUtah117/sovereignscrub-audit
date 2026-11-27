import AccessControl "mo:caffeineai-authorization/access-control";
import Map "mo:core/Map";
import Set "mo:core/Set";
import List "mo:core/List";

module {
  type AuditCertificate = {
    id : Text;
    owner : Principal;
    preScrubHash : Text;
    postScrubHash : Text;
    ipfsCid : Text;
    fileCategory : Text;
    strippedTags : [Text];
    osdpEpsilon : ?Float;
    scheduledReleaseTime : Int;
    createdAt : Int;
    pdpVerified : Bool;
    pdpLastChecked : ?Int;
  };

  type UserAccount = {
    principal : Principal;
    tier : { #Free; #Pro };
    creditsBalance : Nat;
    totalAudits : Nat;
    createdAt : Int;
  };

  type TreasuryEntry = {
    id : Nat;
    amount : Nat;
    destination : Text;
    memo : Text;
    recordedBy : Principal;
    createdAt : Int;
  };

  public type OldActor = {};

  public type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    certificates : Map.Map<Text, AuditCertificate>;
    accounts : Map.Map<Principal, UserAccount>;
    pdpAllowList : Set.Set<Text>;
    facilitators : Set.Set<Principal>;
    usedTxRefs : Set.Set<Text>;
    treasuryLog : List.List<TreasuryEntry>;
    counters : { var nextCertId : Nat; var nextTreasuryId : Nat };
  };

  public func migration(_ : OldActor) : NewActor {
    {
      accessControlState = AccessControl.initState();
      certificates = Map.empty();
      accounts = Map.empty();
      pdpAllowList = Set.empty();
      facilitators = Set.empty();
      usedTxRefs = Set.empty();
      treasuryLog = List.empty();
      counters = { var nextCertId = 0; var nextTreasuryId = 0 };
    };
  };
};
