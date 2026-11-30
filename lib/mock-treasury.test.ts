// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MOCK_MEMBERS, MOCK_SUPPLIER, createMockTreasuryApi } from "./mock-treasury";
import type { Signer } from "./stellar";

const HOUR = 3_600n;
const DAY = 86_400n;

function setup() {
  let t = 1_800_000_000n;
  const api = createMockTreasuryApi({ now: () => t });
  const signer = (i: number): Signer => ({ address: MOCK_MEMBERS[i]!, signTransaction: async (x) => x });
  return { api, signer, advance: (secs: bigint) => (t += secs) };
}

describe("mock treasury", () => {
  it("starts with an executed, a passed and a voting proposal", async () => {
    const { api } = setup();
    expect(await api.nextProposalId()).toBe(3n);
    expect(await Promise.all([0n, 1n, 2n].map((id) => api.status(id)))).toEqual(["Executed", "Passed", "Voting"]);
    expect(await api.balance()).toBe(3_450n * 10_000_000n);
  });

  it("follows the contract's vote rules and error codes", async () => {
    const { api, signer } = setup();
    await api.vote(signer(1), 2n, true);
    expect(await api.hasVoted(2n, MOCK_MEMBERS[1])).toBe(true);
    await expect(api.vote(signer(1), 2n, true)).rejects.toMatchObject({ contractCode: 7 });
    await expect(api.vote({ ...signer(0), address: MOCK_SUPPLIER }, 2n, true)).rejects.toMatchObject({ contractCode: 2 });
    await expect(api.vote(signer(3), 1n, true)).rejects.toMatchObject({ contractCode: 6 });
    await expect(api.proposal(9n)).rejects.toMatchObject({ contractCode: 5 });
  });

  it("enforces the delay, then pays and records the payment", async () => {
    const { api, signer, advance } = setup();
    await expect(api.execute(signer(3), 1n)).rejects.toMatchObject({ contractCode: 12 });
    advance(10n * HOUR);
    await api.execute(signer(3), 1n);
    expect(await api.status(1n)).toBe("Executed");
    expect(await api.balance()).toBe(3_330n * 10_000_000n);
    expect((await api.recentPayments())[0]).toMatchObject({ id: 1n, amount: 1_200_000_000n });
  });

  it("creates proposals that only later members cannot vote on", async () => {
    const { api, signer, advance } = setup();
    // Pass proposal 2 (add the supplier as a member).
    await api.vote(signer(1), 2n, true);
    await api.vote(signer(3), 2n, true);
    advance(2n * DAY + 12n * HOUR);
    const older = await api.propose(signer(1), { type: "Payment", to: MOCK_SUPPLIER, amount: 1n }, "a".repeat(64));
    await api.execute(signer(0), 2n);
    expect(await api.isMember(MOCK_SUPPLIER)).toBe(true);
    const supplier = { ...signer(0), address: MOCK_SUPPLIER };
    const newer = await api.propose(signer(1), { type: "Payment", to: MOCK_SUPPLIER, amount: 1n }, "b".repeat(64));
    await expect(api.vote(supplier, older, true)).rejects.toMatchObject({ contractCode: 20 });
    await api.vote(supplier, newer, true);
  });

  it("caps open proposals and lets the proposer cancel", async () => {
    const { api, signer } = setup();
    const kind = { type: "Payment" as const, to: MOCK_SUPPLIER, amount: 1n };
    await api.propose(signer(0), kind, "c".repeat(64));
    await api.propose(signer(0), kind, "c".repeat(64));
    // Proposal 2 by member 0 is already open: that makes 3.
    await expect(api.propose(signer(0), kind, "c".repeat(64))).rejects.toMatchObject({ contractCode: 4 });
    await expect(api.cancel(signer(1), 3n)).rejects.toMatchObject({ contractCode: 15 });
    await api.cancel(signer(0), 3n);
    expect(await api.status(3n)).toBe("Cancelled");
  });

  it("registers one phone per member", async () => {
    const { api, signer } = setup();
    await expect(api.registerPhone(signer(0), "ab".repeat(32))).rejects.toMatchObject({ contractCode: 24 });
    await api.registerPhone(signer(0), "cd".repeat(32));
    expect(await api.hasPhone(MOCK_MEMBERS[0])).toBe(true);
    await api.unregisterPhone(signer(0));
    expect(await api.hasPhone(MOCK_MEMBERS[0])).toBe(false);
  });
});
