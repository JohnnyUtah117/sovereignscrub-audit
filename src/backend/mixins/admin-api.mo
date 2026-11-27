import Map "mo:core/Map";
import Set "mo:core/Set";
import List "mo:core/List";
import Result "mo:core/Result";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Types "../types/common";
import Registry "../lib/registry";

mixin (
  accessControlState : AccessControl.AccessControlState,
  accounts : Map.Map<Principal, Types.UserAccount>,
  pdpAllowList : Set.Set<Text>,
  facilitators : Set.Set<Principal>,
  usedTxRefs : Set.Set<Text>,
  treasuryLog : List.List<Types.TreasuryEntry>,
  counters : Types.Counters,
) {
  /// Admin only. Only https:// URLs are accepted.
  public shared ({ caller }) func addPdpEndpoint(url : Text) : async Result.Result<(), Types.ApiError> {
    Registry.addEndpoint(accessControlState, pdpAllowList, caller, url);
  };

  public shared ({ caller }) func removePdpEndpoint(url : Text) : async Result.Result<(), Types.ApiError> {
    if (not Registry.isAdmin(accessControlState, caller)) { return #err(#Unauthorized) };
    pdpAllowList.remove(Registry.clean(url));
    #ok(());
  };

  public query ({ caller }) func listPdpEndpoints() : async Result.Result<[Text], Types.ApiError> {
    if (not Registry.isAdmin(accessControlState, caller)) { return #err(#Unauthorized) };
    #ok(pdpAllowList.toArray());
  };

  public shared ({ caller }) func authorizeFacilitator(facilitator : Principal) : async Result.Result<(), Types.ApiError> {
    if (not Registry.isAdmin(accessControlState, caller)) { return #err(#Unauthorized) };
    if (facilitator.isAnonymous()) {
      return #err(#InvalidInput("The anonymous principal cannot be a facilitator"));
    };
    facilitators.add(facilitator);
    #ok(());
  };

  public shared ({ caller }) func revokeFacilitator(facilitator : Principal) : async Result.Result<(), Types.ApiError> {
    if (not Registry.isAdmin(accessControlState, caller)) { return #err(#Unauthorized) };
    facilitators.remove(facilitator);
    #ok(());
  };

  public query ({ caller }) func listFacilitators() : async Result.Result<[Principal], Types.ApiError> {
    if (not Registry.isAdmin(accessControlState, caller)) { return #err(#Unauthorized) };
    #ok(facilitators.toArray());
  };

  public shared ({ caller }) func setUserTier(user : Principal, tier : Types.Tier) : async Result.Result<Types.UserAccount, Types.ApiError> {
    if (not Registry.isAdmin(accessControlState, caller)) { return #err(#Unauthorized) };
    if (user.isAnonymous()) {
      return #err(#InvalidInput("The anonymous principal has no account"));
    };
    let account = Registry.getOrCreateAccount(accounts, user);
    let updated = { account with tier };
    accounts.add(user, updated);
    #ok(updated);
  };

  /// Bookkeeping only: records an Admin treasury withdrawal in the log; it does not move funds.
  public shared ({ caller }) func recordTreasuryWithdrawal(amount : Nat, destination : Text, memo : Text) : async Result.Result<Types.TreasuryEntry, Types.ApiError> {
    if (not Registry.isAdmin(accessControlState, caller)) { return #err(#Unauthorized) };
    let dest = Registry.clean(destination);
    if (amount == 0) { return #err(#InvalidInput("Amount must be greater than zero")) };
    if (dest == "") { return #err(#InvalidInput("Destination must not be empty")) };
    if (dest.size() > Registry.maxFieldLength or memo.size() > Registry.maxFieldLength) {
      return #err(#InvalidInput("Destination or memo is too long"));
    };
    let entry : Types.TreasuryEntry = {
      id = counters.nextTreasuryId;
      amount;
      destination = dest;
      memo;
      recordedBy = caller;
      createdAt = Time.now();
    };
    counters.nextTreasuryId += 1;
    treasuryLog.add(entry);
    #ok(entry);
  };

  /// Admin or authorised facilitator only. Rejects a reused txReference. Credits the caller's own account.
  public shared ({ caller }) func recordX402Payment(txReference : Text, creditsPurchased : Nat) : async Result.Result<Types.UserAccount, Types.ApiError> {
    Registry.recordPayment(accessControlState, accounts, facilitators, usedTxRefs, caller, caller, txReference, creditsPurchased);
  };

  /// Admin or authorised facilitator only. Rejects a reused txReference. Credits the target user's account.
  public shared ({ caller }) func recordX402PaymentFor(target : Principal, txReference : Text, creditsPurchased : Nat) : async Result.Result<Types.UserAccount, Types.ApiError> {
    Registry.recordPayment(accessControlState, accounts, facilitators, usedTxRefs, caller, target, txReference, creditsPurchased);
  };
};
