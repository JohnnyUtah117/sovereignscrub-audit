import Map "mo:core/Map";
import Set "mo:core/Set";
import List "mo:core/List";
import Principal "mo:core/Principal";
import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import Expose "mo:caffeineai-oql/Expose";
import Entity "mo:caffeineai-oql/Entity";
import MapEntity "mo:caffeineai-oql/MapEntity";
import SetEntity "mo:caffeineai-oql/SetEntity";
import ListEntity "mo:caffeineai-oql/ListEntity";
import RecordValue "mo:caffeineai-oql/RecordValue";
import NatValue "mo:caffeineai-oql/NatValue";
import IntValue "mo:caffeineai-oql/IntValue";
import FloatValue "mo:caffeineai-oql/FloatValue";
import BoolValue "mo:caffeineai-oql/BoolValue";
import TextValue "mo:caffeineai-oql/TextValue";
import PrincipalValue "mo:caffeineai-oql/PrincipalValue";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Types "types/common";
import AuditMixin "mixins/audit-api";
import AdminMixin "mixins/admin-api";
import ApiDocMixin "mixins/api-doc";

actor {
  let accessControlState : AccessControl.AccessControlState;
  let certificates : Map.Map<Text, Types.AuditCertificate>;
  let accounts : Map.Map<Principal, Types.UserAccount>;
  let pdpAllowList : Set.Set<Text>;
  let facilitators : Set.Set<Principal>;
  let usedTxRefs : Set.Set<Text>;
  let treasuryLog : List.List<Types.TreasuryEntry>;
  let counters : Types.Counters;

  /// Sample principal for OQL schema discovery; the value is ignored.
  transient let anyP = Principal.fromText("aaaaa-aa");

  include MixinAuthorization(accessControlState, null);

  /// Callback for HTTPS outcalls; strips non-deterministic headers.
  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  include AuditMixin(accessControlState, certificates, accounts, pdpAllowList, counters, transform);
  include AdminMixin(accessControlState, accounts, pdpAllowList, facilitators, usedTxRefs, treasuryLog, counters);
  include ApiDocMixin();

  include Expose({
    entities = [
      // Owners read their own certificates; the Admin/agent reads all.
      certificates.toEntityManual("certificate", "AuditCertificate", "id")
        .sample({
          id = "";
          owner = anyP;
          preScrubHash = "";
          postScrubHash = "";
          ipfsCid = "";
          fileCategory = "";
          strippedTags = [""];
          osdpEpsilon = ?0.0;
          scheduledReleaseTime = 0;
          createdAt = 0;
          pdpVerified = false;
          pdpLastChecked = ?0;
        })
        .payload("id", func c = c.id)
        .payload("owner", func c = c.owner)
        .payload("preScrubHash", func c = c.preScrubHash)
        .payload("postScrubHash", func c = c.postScrubHash)
        .payload("ipfsCid", func c = c.ipfsCid)
        .payload("fileCategory", func c = c.fileCategory)
        .payload("strippedTags", func c = c.strippedTags.values().join(", "))
        .payload("strippedTagCount", func c = c.strippedTags.size())
        .payload("osdpEpsilon", func c = c.osdpEpsilon)
        .payload("scheduledReleaseTime", func c = c.scheduledReleaseTime)
        .payload("createdAt", func c = c.createdAt)
        .payload("pdpVerified", func c = c.pdpVerified)
        .payload("pdpLastChecked", func c = c.pdpLastChecked)
        .ownedBy("owner")
        .controllerOrScoped()
        .build(),
      accounts.toEntityManual("account", "UserAccount", "principal")
        .sample({
          principal = anyP;
          tier = #Free;
          creditsBalance = 0;
          totalAudits = 0;
          createdAt = 0;
        })
        .payload("principal", func a = a.principal)
        .payload("tier", func a = switch (a.tier) { case (#Free) { "Free" }; case (#Pro) { "Pro" } })
        .payload("creditsBalance", func a = a.creditsBalance)
        .payload("totalAudits", func a = a.totalAudits)
        .payload("createdAt", func a = a.createdAt)
        .ownedBy("principal")
        .controllerOrScoped()
        .build(),
      treasuryLog.toEntity("treasuryEntry", "TreasuryEntry", "id")
        .sample({
          id = 0;
          amount = 0;
          destination = "";
          memo = "";
          recordedBy = anyP;
          createdAt = 0;
        })
        .controllerOnly()
        .build(),
      pdpAllowList.toEntityManual("pdpEndpoint", "PdpEndpoint", "url")
        .sample("")
        .payload("url", func u = u)
        .controllerOnly()
        .build(),
      facilitators.toEntityManual("facilitator", "Facilitator", "principal")
        .sample(anyP)
        .payload("principal", func p = p)
        .controllerOnly()
        .build(),
      usedTxRefs.toEntityManual("usedPayment", "UsedPayment", "txReference")
        .sample("")
        .payload("txReference", func r = r)
        .controllerOnly()
        .build(),
    ];
  });
};
