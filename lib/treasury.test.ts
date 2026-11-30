// @vitest-environment node
import { Keypair, scValToNative, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { encodeConfig, encodeKind } from "./stellar";
import {
  DecodeError,
  type ProposalKind,
  type TreasuryConfig,
  decodeAddressList,
  decodeConfig,
  decodeKind,
  decodeProposal,
  decodeStatus,
  expiresAt,
  meetsPassRule,
} from "./treasury";

const A = Keypair.random().publicKey();
const B = Keypair.random().publicKey();
const config: TreasuryConfig = { quorumBps: 5000, approvalBps: 6000, votingSecs: 3600n, delaySecs: 0n, relay: B };

const native = (v: xdr.ScVal) => scValToNative(v) as unknown;

describe("decodeKind", () => {
  it.each<[string, ProposalKind]>([
    ["Payment", { type: "Payment", to: A, amount: 1_200_000_000n }],
    ["AddMember", { type: "AddMember", member: A }],
    ["RemoveMember", { type: "RemoveMember", member: A }],
    ["ChangeConfig", { type: "ChangeConfig", config }],
    ["ChangeConfig without relay", { type: "ChangeConfig", config: { ...config, relay: null } }],
  ])("round-trips %s through the SDK encoding", (_name, kind) => {
    expect(decodeKind(native(encodeKind(kind)))).toEqual(kind);
  });

  it.each([
    ["unknown variant", ["Burn", A]],
    ["missing amount", ["Payment", A]],
    ["bad address", ["AddMember", "GNOTANADDRESS"]],
    ["not an enum", { Payment: A }],
  ])("rejects %s", (_name, value) => {
    expect(() => decodeKind(value)).toThrow(DecodeError);
  });
});

describe("decodeConfig", () => {
  it("round-trips", () => {
    expect(decodeConfig(native(encodeConfig(config)))).toEqual(config);
  });

  it("rejects a missing field and a wrong type", () => {
    expect(() => decodeConfig({ quorum_bps: 1, approval_bps: 6000, voting_secs: 1n, delay_secs: 0n })).toThrow(
      /Config\.relay/,
    );
    expect(() =>
      decodeConfig({ quorum_bps: 1, approval_bps: 6000, voting_secs: 1, delay_secs: 0n, relay: null }),
    ).toThrow(/voting_secs/);
  });
});

describe("decodeStatus", () => {
  it.each(["Voting", "Passed", "Rejected", "Expired", "Executed", "Cancelled"])("accepts %s", (s) => {
    expect(decodeStatus([s])).toBe(s);
  });

  it("rejects unknown and malformed statuses", () => {
    expect(() => decodeStatus(["Pending"])).toThrow(DecodeError);
    expect(() => decodeStatus("Voting")).toThrow(DecodeError);
    expect(() => decodeStatus(["Voting", 1])).toThrow(DecodeError);
  });
});

// The proposal as the testnet treasury returned it (docs/TESTNET.md in the
// contracts repo), in scValToNative's shape.
const testnetProposal = {
  approval_bps: 6000,
  created_at: 1796052620n,
  description_hash: new Uint8Array(
    "e1c4166fdf58c9796f4d39dd97706bd85fc517f122043ebb1242978f83c27b58".match(/../g)!.map((h) => parseInt(h, 16)),
  ),
  eligible: 3,
  executable_at: 1796056220n,
  id: 0n,
  kind: ["ChangeConfig", { approval_bps: 6000, delay_secs: 0n, quorum_bps: 5000, relay: B, voting_secs: 3600n }],
  no: 0,
  proposer: A,
  quorum_bps: 5000,
  state: ["Open"],
  voting_ends_at: 1796056220n,
  yes: 2,
};

describe("decodeProposal", () => {
  it("decodes every field", () => {
    expect(decodeProposal(testnetProposal)).toEqual({
      id: 0n,
      proposer: A,
      kind: { type: "ChangeConfig", config },
      descriptionHash: "e1c4166fdf58c9796f4d39dd97706bd85fc517f122043ebb1242978f83c27b58",
      createdAt: 1796052620n,
      votingEndsAt: 1796056220n,
      executableAt: 1796056220n,
      eligible: 3,
      quorumBps: 5000,
      approvalBps: 6000,
      yes: 2,
      no: 0,
      state: "Open",
    });
  });

  it("rejects a short hash and a negative tally", () => {
    expect(() => decodeProposal({ ...testnetProposal, description_hash: new Uint8Array(31) })).toThrow(
      /description_hash/,
    );
    expect(() => decodeProposal({ ...testnetProposal, yes: -1 })).toThrow(/yes/);
  });
});

describe("decodeAddressList", () => {
  it("accepts accounts and contracts", () => {
    const c = "CD7Q44I7BD4OEF3VL5HI23CD4V54VBESI6Y5FZZ6DRU7QGJ4IPGVSRLU";
    expect(decodeAddressList([A, c])).toEqual([A, c]);
    expect(() => decodeAddressList([A, 3])).toThrow(DecodeError);
  });
});

describe("meetsPassRule", () => {
  const base = { eligible: 10, quorumBps: 5000, approvalBps: 6000 };

  it("passes exactly at quorum and approval, fails one below", () => {
    expect(meetsPassRule({ ...base, yes: 3, no: 2 })).toBe(true); // 5 of 10 voted, 60% yes
    expect(meetsPassRule({ ...base, yes: 3, no: 1 })).toBe(false); // 4 of 10: below quorum
    expect(meetsPassRule({ ...base, yes: 6, no: 4 })).toBe(true); // 60% exactly
    expect(meetsPassRule({ ...base, yes: 5, no: 4 })).toBe(false); // 55.5%
  });

  it("needs at least one yes", () => {
    expect(meetsPassRule({ eligible: 1, quorumBps: 1, approvalBps: 5001, yes: 0, no: 0 })).toBe(false);
  });
});

describe("expiresAt", () => {
  it("is 14 days after executable_at", () => {
    expect(expiresAt({ executableAt: 100n })).toBe(100n + 14n * 86_400n);
  });
});
