export type SignalLinkStatus = "linked" | "pending" | "failed";

/** The order may have been accepted even if the signal link failed. */
export function signalLinkStatus(signalId: string, result: unknown): SignalLinkStatus {
  if (!result || typeof result !== "object" || !("signalId" in result) || result.signalId !== signalId) {
    return "failed";
  }
  if ("linked" in result && result.linked === true && "verifiedByBroker" in result && result.verifiedByBroker === true) {
    return "linked";
  }
  return "reason" in result && result.reason === "order_not_filled" ? "pending" : "failed";
}
