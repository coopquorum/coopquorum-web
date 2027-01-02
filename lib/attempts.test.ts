// @vitest-environment node
import { describe, expect, it } from "vitest";
import { findTries } from "./attempts";
import { createMockTreasuryApi } from "./mock-treasury";
import { explorerHref } from "./routes";

describe("findTries", () => {
  it("picks the newest matching proposal for each try, and all are refused", async () => {
    const api = createMockTreasuryApi({ now: () => 1_800_000_000n });
    const tries = await findTries(api);
    expect(tries.map((t) => [t.key, t.attempt.call, t.attempt.id])).toEqual([
      ["unapproved", "execute", 2n],
      ["repeat", "execute", 0n],
      ["stranger", "vote", 2n],
    ]);
    // VotingNotEnded, AlreadyExecuted, NotMember
    expect(await Promise.all(tries.map((t) => api.refusal(t.attempt)))).toEqual([21, 13, 2]);
  });

  it("leaves out tries with no matching proposal", async () => {
    const api = createMockTreasuryApi();
    expect(await findTries({ ...api, nextProposalId: async () => 0n })).toEqual([]);
    const onlyExecuted = await findTries({ ...api, nextProposalId: async () => 1n });
    expect(onlyExecuted.map((t) => t.key)).toEqual(["repeat", "stranger"]);
  });
});

describe("explorerHref", () => {
  it("uses the explorer's own network names", () => {
    expect(explorerHref("testnet", "CABC")).toBe("https://stellar.expert/explorer/testnet/contract/CABC");
    expect(explorerHref("mainnet", "CABC")).toBe("https://stellar.expert/explorer/public/contract/CABC");
    expect(explorerHref("futurenet", "CABC")).toBeUndefined();
  });
});
