import { describe, expect, it } from "vitest";
import {
  errorText,
  fill,
  kindEffect,
  kindSummary,
  rulesSentence,
  statusTab,
  statusTone,
  timeLine,
} from "./present";
import type { TreasuryConfig } from "./treasury";

const asset = { code: "XLM", decimals: 7 };
const G = "GDLLELI5ZBQVNO3ITENVHBGSIE45ARXFBLP2GMFBJQUSGJPOQVJJD5ZA";
const config: TreasuryConfig = { quorumBps: 5000, approvalBps: 6000, votingSecs: 172_800n, delaySecs: 43_200n, relay: G };

describe("fill", () => {
  it("replaces known placeholders and leaves others", () => {
    expect(fill("{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });
});

describe("kind text", () => {
  it("summarises and explains each kind", () => {
    expect(kindSummary({ type: "Payment", to: G, amount: 1_200_000_000n }, asset)).toBe("Pay 120 XLM to GDLL…D5ZA");
    expect(kindEffect({ type: "Payment", to: G, amount: 1_200_000_000n }, asset)).toBe(
      "If this passes, the treasury pays 120 XLM to GDLL…D5ZA.",
    );
    expect(kindSummary({ type: "AddMember", member: G }, asset)).toBe("Add GDLL…D5ZA as a member");
    expect(kindSummary({ type: "RemoveMember", member: G }, asset)).toBe("Remove GDLL…D5ZA from the co-op");
    expect(kindSummary({ type: "ChangeConfig", config }, asset)).toBe("Change the voting rules");
    expect(kindEffect({ type: "ChangeConfig", config }, asset)).toContain("Voting lasts 2 days.");
  });
});

describe("rulesSentence", () => {
  it("states thresholds, voting, delay and SMS", () => {
    expect(rulesSentence(config)).toBe(
      "Proposals need 50% of members to vote and 60% of votes to be yes. Voting lasts 2 days. " +
        "Payments go out 12 hours after voting ends. Members can vote by SMS.",
    );
  });

  it("covers no delay and no relay", () => {
    const s = rulesSentence({ ...config, delaySecs: 0n, relay: null, quorumBps: 3333 });
    expect(s).toContain("33.33% of members");
    expect(s).toContain("as soon as voting ends");
    expect(s).toContain("SMS voting is off.");
  });
});

describe("status", () => {
  it("maps tones and tabs", () => {
    expect(statusTone("Voting")).toBe("harvest");
    expect(statusTone("Passed")).toBe("field");
    expect(statusTone("Rejected")).toBe("clay");
    expect(statusTone("Expired")).toBe("furrow");
    expect(statusTab("Voting")).toBe("voting");
    expect(statusTab("Passed")).toBe("passed");
    expect(statusTab("Executed")).toBe("closed");
  });
});

describe("timeLine", () => {
  const p = { votingEndsAt: 1_000n, executableAt: 2_000n };
  it("counts down voting, the delay and the execution window", () => {
    expect(timeLine("Voting", p, 1_000n - 3_660n, 9_999n)).toBe("Voting ends in 1 hour 1 minute");
    expect(timeLine("Passed", p, 1_500n, 9_999n)).toBe("Can be carried out in 8 minutes 20 seconds");
    expect(timeLine("Passed", p, 2_000n, 2_000n + 86_400n)).toBe("Can be carried out for 1 day more");
    expect(timeLine("Executed", p, 0n, 0n)).toBeNull();
  });
});

describe("errorText", () => {
  it("uses the contract message for a contract code, else the network message", () => {
    expect(errorText({ contractCode: 7 })).toBe("You have already voted on this proposal.");
    expect(errorText(new Error("fetch failed"))).toMatch(/Can't reach the network/);
    expect(errorText(undefined)).toMatch(/Can't reach the network/);
  });
});
