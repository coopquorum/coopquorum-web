// An in-memory `TreasuryApi` for end-to-end tests and offline development,
// enabled with NEXT_PUBLIC_TREASURY_MOCK=1. It applies the same status rules
// as the contract (SPEC.md) and the same error codes, so the screens behave as
// they would against testnet. It is never used when the flag is off.

import type { Attempt, PaidEvent, Signer, TreasuryApi, TxResult, VotedEvent } from "./stellar";
import { StellarError } from "./stellar";
import {
  type Proposal,
  type ProposalKind,
  type ProposalStatus,
  type TreasuryConfig,
  expiresAt,
  meetsPassRule,
} from "./treasury";

export const MOCK_MEMBERS = [
  "GDLLELI5ZBQVNO3ITENVHBGSIE45ARXFBLP2GMFBJQUSGJPOQVJJD5ZA",
  "GA3R4XGFBB224BGKP64PK6B6WXUYVZVFRHPD7GZFJ2CHZEQJSIW7DCXG",
  "GCOLKTCAKFBKYUUR3UCVCZVDWCT56SR3WWMJ4NYMLXCGR4DS3S5P5DKL",
  "GDZ4VQTEV4M4OTTZPXSS2XAETXB6AYM3NHEG7AGPBAS3D63KPQOC4PE7",
] as const;
export const MOCK_SUPPLIER = "GC7RY4PN452R7CEJE5UIKLZD43IVRVR3CDCBST7XD36QXGTZKXKZY7IG";

const UNIT = 10_000_000n;
const HOUR = 3_600n;
const DAY = 86_400n;
const ZERO_HASH = "0".repeat(64);

/** Descriptions of the seeded proposals, in id order, with their hashes. */
export const MOCK_DESCRIPTIONS = [
  {
    hash: "8b3aaac3428b8ff1291a5d73e5bdb0cf33e367de05e5ffdacd9331a61fc378cf",
    title: "Pay Kano Seeds for maize seed",
    body: "400 XLM for 20 bags of certified maize seed, delivered before planting.",
  },
  {
    hash: "555de5f6d20e27bb79524c41947e471437ba93bb4888bf53097892c7c3a01350",
    title: "Hire a truck for the harvest",
    body: "120 XLM to move the harvest from the farms to the market in Kano.",
  },
  {
    hash: "eb6872d39b8a702dcf4af227ddd815238880ebe325a37640f5fac3f6c35ca923",
    title: "Admit Kano Seeds as a member",
    body: "They supply our seed and want to join the co-op and pay dues.",
  },
] as const;

// Error codes from SPEC.md.
const E = {
  NotMember: 2,
  InvalidAmount: 3,
  TooManyOpenProposals: 4,
  ProposalNotFound: 5,
  VotingClosed: 6,
  AlreadyVoted: 7,
  NotPassed: 11,
  DelayNotElapsed: 12,
  AlreadyExecuted: 13,
  InsufficientFunds: 14,
  NotProposer: 15,
  AlreadyMember: 16,
  TargetNotMember: 17,
  LastMember: 19,
  NotEligible: 20,
  VotingNotEnded: 21,
  ProposalExpired: 22,
  ProposalCancelled: 23,
  PhoneAlreadyRegistered: 24,
} as const;

interface State {
  config: TreasuryConfig;
  balance: bigint;
  members: string[];
  /** The proposal id from which each member may vote. */
  since: Map<string, bigint>;
  dues: Map<string, bigint>;
  phones: Map<string, string>;
  proposals: Proposal[];
  votes: VotedEvent[];
  payments: PaidEvent[];
  txCount: number;
}

function fail(code: number): never {
  throw new StellarError(`Contract error ${code}`, code);
}

export interface MockOptions {
  /** Seconds since the epoch; defaults to the wall clock plus `advance()`. */
  now?: () => bigint;
  /** Milliseconds each write takes, to show pending states. */
  latencyMs?: number;
}

export type MockTreasuryApi = TreasuryApi & {
  /** Moves the mock's clock forward, for tests of deadlines. */
  advance(secs: bigint): void;
};

export function createMockTreasuryApi(opts: MockOptions = {}): MockTreasuryApi {
  let offset = 0n;
  const base = opts.now ?? (() => BigInt(Math.floor(Date.now() / 1000)));
  const now = () => base() + offset;
  const t0 = now();
  const [a, b, c, d] = MOCK_MEMBERS;
  const config: TreasuryConfig = {
    quorumBps: 5000,
    approvalBps: 6000,
    votingSecs: 2n * DAY,
    delaySecs: 12n * HOUR,
    relay: MOCK_SUPPLIER,
  };

  const proposal = (p: Partial<Proposal> & Pick<Proposal, "id" | "proposer" | "kind" | "createdAt">): Proposal => ({
    descriptionHash: ZERO_HASH,
    votingEndsAt: p.createdAt + config.votingSecs,
    executableAt: p.createdAt + config.votingSecs + config.delaySecs,
    eligible: 4,
    quorumBps: config.quorumBps,
    approvalBps: config.approvalBps,
    yes: 0,
    no: 0,
    state: "Open",
    ...p,
  });

  const s: State = {
    config,
    balance: 3_450n * UNIT,
    members: [a, b, c, d],
    since: new Map(MOCK_MEMBERS.map((m) => [m, 0n])),
    dues: new Map([
      [a, 1_500n * UNIT],
      [b, 1_200n * UNIT],
      [c, 750n * UNIT],
      [d, 0n],
    ]),
    phones: new Map([[c, "ab".repeat(32)]]),
    proposals: [
      proposal({
        id: 0n,
        descriptionHash: MOCK_DESCRIPTIONS[0].hash,
        proposer: a,
        kind: { type: "Payment", to: MOCK_SUPPLIER, amount: 400n * UNIT },
        createdAt: t0 - 5n * DAY,
        yes: 3,
        no: 1,
        state: "Executed",
      }),
      proposal({
        id: 1n,
        descriptionHash: MOCK_DESCRIPTIONS[1].hash,
        proposer: b,
        kind: { type: "Payment", to: MOCK_SUPPLIER, amount: 120n * UNIT },
        createdAt: t0 - 2n * DAY - 2n * HOUR,
        yes: 3,
        no: 0,
      }),
      proposal({
        id: 2n,
        descriptionHash: MOCK_DESCRIPTIONS[2].hash,
        proposer: a,
        kind: { type: "AddMember", member: MOCK_SUPPLIER },
        createdAt: t0 - 6n * HOUR,
        yes: 1,
        no: 1,
      }),
    ],
    votes: [
      { id: 1n, member: a, support: true, viaSms: false },
      { id: 1n, member: b, support: true, viaSms: false },
      { id: 1n, member: c, support: true, viaSms: true },
      { id: 2n, member: a, support: true, viaSms: false },
      { id: 2n, member: c, support: false, viaSms: true },
    ],
    payments: [
      { to: MOCK_SUPPLIER, id: 0n, amount: 400n * UNIT, ledger: 100, closedAt: new Date(Number(t0 - 2n * DAY) * 1000) },
    ],
    txCount: 0,
  };

  function get(id: bigint): Proposal {
    const p = s.proposals[Number(id)];
    if (p === undefined || id < 0n) fail(E.ProposalNotFound);
    return p;
  }

  function statusOf(p: Proposal): ProposalStatus {
    if (p.state === "Executed") return "Executed";
    if (p.state === "Cancelled") return "Cancelled";
    const t = now();
    if (t < p.votingEndsAt) return "Voting";
    if (!meetsPassRule(p)) return "Rejected";
    if (t >= expiresAt(p)) return "Expired";
    return "Passed";
  }

  function requireMember(m: string) {
    if (!s.members.includes(m)) fail(E.NotMember);
  }

  async function tx<T>(f: () => T): Promise<TxResult & { result: T }> {
    if (opts.latencyMs) await new Promise((r) => setTimeout(r, opts.latencyMs));
    const result = f();
    s.txCount += 1;
    return { hash: s.txCount.toString(16).padStart(64, "0"), value: result, result };
  }

  function checkKind(kind: ProposalKind) {
    if (kind.type === "Payment" && kind.amount <= 0n) fail(E.InvalidAmount);
    if (kind.type === "AddMember" && s.members.includes(kind.member)) fail(E.AlreadyMember);
    if (kind.type === "RemoveMember") {
      if (!s.members.includes(kind.member)) fail(E.TargetNotMember);
      if (s.members.length === 1) fail(E.LastMember);
    }
  }

  /** Throws the contract's error unless `id` can be carried out now. */
  function checkExecute(id: bigint): Proposal {
    const p = get(id);
    const st = statusOf(p);
    if (st === "Executed") fail(E.AlreadyExecuted);
    if (st === "Cancelled") fail(E.ProposalCancelled);
    if (st === "Voting") fail(E.VotingNotEnded);
    if (st === "Rejected") fail(E.NotPassed);
    if (st === "Expired") fail(E.ProposalExpired);
    if (now() < p.executableAt) fail(E.DelayNotElapsed);
    checkKind(p.kind);
    return p;
  }

  return {
    advance: (secs) => {
      offset += secs;
    },
    balance: async () => s.balance,
    config: async () => ({ ...s.config }),
    members: async () => [...s.members],
    isMember: async (m) => s.members.includes(m),
    duesPaid: async (m) => s.dues.get(m) ?? 0n,
    hasPhone: async (m) => s.phones.has(m),
    nextProposalId: async () => BigInt(s.proposals.length),
    proposal: async (id) => ({ ...get(id) }),
    status: async (id) => statusOf(get(id)),
    hasVoted: async (id, m) => s.votes.some((v) => v.id === id && v.member === m),
    recentPayments: async () => [...s.payments].reverse(),
    votes: async (id) => s.votes.filter((v) => v.id === id),
    now: async () => now(),
    refusal: async ({ call, id }: Attempt) => {
      if (call === "vote") return E.NotMember;
      try {
        checkExecute(id);
        return null;
      } catch (e) {
        return (e as StellarError).contractCode ?? null;
      }
    },

    payDues: (signer: Signer, amount: bigint) =>
      tx(() => {
        requireMember(signer.address);
        if (amount <= 0n) fail(E.InvalidAmount);
        s.balance += amount;
        s.dues.set(signer.address, (s.dues.get(signer.address) ?? 0n) + amount);
      }),
    propose: async (signer, kind, descriptionHash) => {
      const { result } = await tx(() => {
        requireMember(signer.address);
        const open = s.proposals.filter((p) => p.proposer === signer.address && statusOf(p) === "Voting").length;
        if (open >= 3) fail(E.TooManyOpenProposals);
        checkKind(kind);
        const id = BigInt(s.proposals.length);
        const t = now();
        s.proposals.push(
          proposal({
            id,
            proposer: signer.address,
            kind,
            descriptionHash,
            createdAt: t,
            votingEndsAt: t + s.config.votingSecs,
            executableAt: t + s.config.votingSecs + s.config.delaySecs,
            eligible: s.members.length,
            quorumBps: s.config.quorumBps,
            approvalBps: s.config.approvalBps,
          }),
        );
        return id;
      });
      return result;
    },
    vote: (signer, id, support) =>
      tx(() => {
        requireMember(signer.address);
        const p = get(id);
        if (p.state === "Cancelled") fail(E.ProposalCancelled);
        if (statusOf(p) !== "Voting") fail(E.VotingClosed);
        if ((s.since.get(signer.address) ?? 0n) > id) fail(E.NotEligible);
        if (s.votes.some((v) => v.id === id && v.member === signer.address)) fail(E.AlreadyVoted);
        s.votes.push({ id, member: signer.address, support, viaSms: false });
        if (support) p.yes += 1;
        else p.no += 1;
      }),
    cancel: (signer, id) =>
      tx(() => {
        const p = get(id);
        if (p.proposer !== signer.address) fail(E.NotProposer);
        if (statusOf(p) !== "Voting") fail(E.VotingClosed);
        p.state = "Cancelled";
      }),
    execute: (_signer, id) =>
      tx(() => {
        const p = checkExecute(id);
        const k = p.kind;
        if (k.type === "Payment") {
          if (s.balance < k.amount) fail(E.InsufficientFunds);
          s.balance -= k.amount;
          s.payments.push({ to: k.to, id, amount: k.amount, ledger: 200 + s.txCount, closedAt: new Date() });
        } else if (k.type === "AddMember") {
          s.members.push(k.member);
          s.since.set(k.member, BigInt(s.proposals.length));
        } else if (k.type === "RemoveMember") {
          s.members = s.members.filter((m) => m !== k.member);
          s.phones.delete(k.member);
        } else {
          s.config = { ...k.config };
        }
        p.state = "Executed";
      }),
    registerPhone: (signer, phoneHash) =>
      tx(() => {
        requireMember(signer.address);
        for (const [m, h] of s.phones) if (h === phoneHash && m !== signer.address) fail(E.PhoneAlreadyRegistered);
        s.phones.set(signer.address, phoneHash);
      }),
    unregisterPhone: (signer) =>
      tx(() => {
        requireMember(signer.address);
        s.phones.delete(signer.address);
      }),
  };
}
