import Map "mo:core/Map";
import Set "mo:core/Set";
import Result "mo:core/Result";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import AccessControl "mo:caffeineai-authorization/access-control";
import Types "../types/common";
import Registry "../lib/registry";

mixin (
  accessControlState : AccessControl.AccessControlState,
  certificates : Map.Map<Text, Types.AuditCertificate>,
  accounts : Map.Map<Principal, Types.UserAccount>,
  pdpAllowList : Set.Set<Text>,
  counters : Types.Counters,
  transform : OutCall.Transform,
) {
  /// Authenticated callers only. Deducts 1 credit (Pro accounts are free). A duplicate postHash returns the existing certificate.
  public shared ({ caller }) func commitAuditCertificate(
    preHash : Text,
    postHash : Text,
    cid : Text,
    category : Text,
    tags : [Text],
    epsilon : ?Float,
    releaseTime : Int,
  ) : async Result.Result<Types.AuditCertificate, Types.ApiError> {
    Registry.commit(certificates, accounts, counters, caller, preHash, postHash, cid, category, tags, epsilon, releaseTime);
  };

  /// Public. Matches post-scrub hash, pre-scrub hash or IPFS CID.
  public query ({ caller }) func verifyByHashOrCid(queryHash : Text) : async ?Types.AuditCertificate {
    Registry.findByHashOrCid(certificates, caller, queryHash);
  };

  /// The caller's own certificates only.
  public query ({ caller }) func getUserCertificates(page : Nat, pageSize : Nat) : async Types.CertificatePage {
    Registry.pageForOwner(certificates, caller, page, pageSize);
  };

  /// HTTPS outcall (max_response_bytes 2048, transform wired from main.mo). Owner only, allow-listed URLs only.
  public shared ({ caller }) func verifyFilecoinPdpProof(certId : Text, pdpApiUrl : Text) : async Result.Result<Bool, Types.ApiError> {
    await Registry.verifyPdp(certificates, pdpAllowList, transform, caller, certId, pdpApiUrl);
  };

  /// Admin only.
  public query ({ caller }) func getSystemTelemetry() : async Types.SystemTelemetry {
    Registry.telemetry(accessControlState, certificates, caller);
  };

  /// Creates a Free account with 5 starting credits on first signed-in use.
  public shared ({ caller }) func getMyAccount() : async Result.Result<Types.UserAccount, Types.ApiError> {
    if (caller.isAnonymous()) { return #err(#Unauthorized) };
    #ok(Registry.getOrCreateAccount(accounts, caller));
  };
};
