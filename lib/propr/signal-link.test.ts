import { expect, test } from "bun:test";
import { signalLinkStatus } from "./signal-link";

test("only the matching broker-confirmed entry consumes an attached signal", () => {
  const result = { signalId: "a", linked: true, verifiedByBroker: true };
  expect(signalLinkStatus("a", result)).toBe("linked");
  expect(signalLinkStatus("b", result)).toBe("failed");
  expect(signalLinkStatus("a", { ...result, verifiedByBroker: false })).toBe("failed");
  expect(signalLinkStatus("a", { signalId: "a", linked: false, reason: "order_not_filled" })).toBe("pending");
  expect(signalLinkStatus("a", undefined)).toBe("failed");
});
