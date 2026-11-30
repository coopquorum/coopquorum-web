// The treasury's types as the web app sees them, and decoders from the values
// `scValToNative` returns. The shapes follow coopquorum-contracts/SPEC.md:
// structs are maps with snake_case keys, enums are arrays whose first item is
// the variant name, u64 and i128 are bigint, and Option::None is null.
//
// Decoders check every field and throw `DecodeError` on anything unexpected,
// so a contract upgrade that changes a type fails loudly instead of rendering
// wrong numbers.

export class DecodeError extends Error {}

export interface TreasuryConfig {
  quorumBps: number;
  approvalBps: number;
  votingSecs: bigint;
  delaySecs: bigint;
  relay: string | null;
}

export type ProposalKind =
  | { type: "Payment"; to: string; amount: bigint }
  | { type: "AddMember"; member: string }
  | { type: "RemoveMember"; member: string }
  | { type: "ChangeConfig"; config: TreasuryConfig };

export type ProposalState = "Open" | "Executed" | "Cancelled";

export type ProposalStatus =
  | "Voting"
  | "Passed"
  | "Rejected"
  | "Expired"
  | "Executed"
  | "Cancelled";

export interface Proposal {
  id: bigint;
  proposer: string;
  kind: ProposalKind;
  descriptionHash: string;
  createdAt: bigint;
  votingEndsAt: bigint;
  executableAt: bigint;
  eligible: number;
  quorumBps: number;
  approvalBps: number;
  yes: number;
  no: number;
  state: ProposalState;
}

export const PROPOSAL_STATUSES: readonly ProposalStatus[] = [
  "Voting",
  "Passed",
  "Rejected",
  "Expired",
  "Executed",
  "Cancelled",
];

const PROPOSAL_STATES: readonly ProposalState[] = ["Open", "Executed", "Cancelled"];

/** Basis-point denominator, as in the contract. */
export const BPS = 10_000;
/** Seconds after `executable_at` during which a passed proposal can run. */
export const EXECUTION_WINDOW_SECS = 14n * 86_400n;

type Native = unknown;

function fail(what: string, value: Native): never {
  let shown: string;
  try {
    shown = JSON.stringify(value, (_k, v: unknown) => (typeof v === "bigint" ? `${v}n` : v));
  } catch {
    shown = String(value);
  }
  throw new DecodeError(`Expected ${what}, got ${shown}`);
}

function isRecord(v: Native): v is Record<string, Native> {
  return typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Uint8Array);
}

function field(obj: Record<string, Native>, key: string, what: string): Native {
  if (!(key in obj)) fail(`${what}.${key}`, obj);
  return obj[key];
}

function u32(v: Native, what: string): number {
  if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 0xffff_ffff) return v;
  return fail(`${what} (u32)`, v);
}

function u64(v: Native, what: string): bigint {
  if (typeof v === "bigint" && v >= 0n && v < 1n << 64n) return v;
  return fail(`${what} (u64)`, v);
}

function i128(v: Native, what: string): bigint {
  if (typeof v === "bigint" && v >= -(1n << 127n) && v < 1n << 127n) return v;
  return fail(`${what} (i128)`, v);
}

const ACCOUNT_OR_CONTRACT = /^[GC][A-Z2-7]{55}$/;

export function decodeAddress(v: Native, what = "address"): string {
  if (typeof v === "string" && ACCOUNT_OR_CONTRACT.test(v)) return v;
  return fail(what, v);
}

function bytes32Hex(v: Native, what: string): string {
  if (v instanceof Uint8Array && v.length === 32) {
    return Array.from(v, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return fail(`${what} (32 bytes)`, v);
}

function variant(v: Native, what: string): [string, Native[]] {
  if (Array.isArray(v) && typeof v[0] === "string") return [v[0], v.slice(1)];
  return fail(`${what} (enum)`, v);
}

export function decodeConfig(v: Native): TreasuryConfig {
  if (!isRecord(v)) fail("Config", v);
  const relay = field(v, "relay", "Config");
  return {
    quorumBps: u32(field(v, "quorum_bps", "Config"), "quorum_bps"),
    approvalBps: u32(field(v, "approval_bps", "Config"), "approval_bps"),
    votingSecs: u64(field(v, "voting_secs", "Config"), "voting_secs"),
    delaySecs: u64(field(v, "delay_secs", "Config"), "delay_secs"),
    relay: relay === null || relay === undefined ? null : decodeAddress(relay, "relay"),
  };
}

export function decodeKind(v: Native): ProposalKind {
  const [name, args] = variant(v, "ProposalKind");
  switch (name) {
    case "Payment":
      if (args.length !== 2) break;
      return { type: "Payment", to: decodeAddress(args[0], "to"), amount: i128(args[1], "amount") };
    case "AddMember":
    case "RemoveMember":
      if (args.length !== 1) break;
      return { type: name, member: decodeAddress(args[0], "member") };
    case "ChangeConfig":
      if (args.length !== 1) break;
      return { type: "ChangeConfig", config: decodeConfig(args[0]) };
  }
  return fail("ProposalKind", v);
}

export function decodeStatus(v: Native): ProposalStatus {
  const [name, args] = variant(v, "ProposalStatus");
  if (args.length === 0 && (PROPOSAL_STATUSES as readonly string[]).includes(name)) {
    return name as ProposalStatus;
  }
  return fail("ProposalStatus", v);
}

function decodeState(v: Native): ProposalState {
  const [name, args] = variant(v, "ProposalState");
  if (args.length === 0 && (PROPOSAL_STATES as readonly string[]).includes(name)) {
    return name as ProposalState;
  }
  return fail("ProposalState", v);
}

export function decodeProposal(v: Native): Proposal {
  if (!isRecord(v)) fail("Proposal", v);
  const f = (key: string) => field(v, key, "Proposal");
  return {
    id: u64(f("id"), "id"),
    proposer: decodeAddress(f("proposer"), "proposer"),
    kind: decodeKind(f("kind")),
    descriptionHash: bytes32Hex(f("description_hash"), "description_hash"),
    createdAt: u64(f("created_at"), "created_at"),
    votingEndsAt: u64(f("voting_ends_at"), "voting_ends_at"),
    executableAt: u64(f("executable_at"), "executable_at"),
    eligible: u32(f("eligible"), "eligible"),
    quorumBps: u32(f("quorum_bps"), "quorum_bps"),
    approvalBps: u32(f("approval_bps"), "approval_bps"),
    yes: u32(f("yes"), "yes"),
    no: u32(f("no"), "no"),
    state: decodeState(f("state")),
  };
}

export function decodeAddressList(v: Native): string[] {
  if (!Array.isArray(v)) fail("Vec<Address>", v);
  return v.map((a) => decodeAddress(a));
}

export function decodeI128(v: Native, what = "i128"): bigint {
  return i128(v, what);
}

export function decodeU64(v: Native, what = "u64"): bigint {
  return u64(v, what);
}

export function decodeBool(v: Native, what = "bool"): boolean {
  if (typeof v === "boolean") return v;
  return fail(what, v);
}

/** Whether the contract's pass rule holds for the tally so far (SPEC.md). */
export function meetsPassRule(p: Pick<Proposal, "yes" | "no" | "eligible" | "quorumBps" | "approvalBps">): boolean {
  const cast = BigInt(p.yes + p.no);
  return (
    cast * BigInt(BPS) >= BigInt(p.quorumBps) * BigInt(p.eligible) &&
    BigInt(p.yes) * BigInt(BPS) >= BigInt(p.approvalBps) * cast &&
    p.yes > 0
  );
}

/** The first second at which a passed, unexecuted proposal counts as expired. */
export function expiresAt(p: Pick<Proposal, "executableAt">): bigint {
  return p.executableAt + EXECUTION_WINDOW_SECS;
}
