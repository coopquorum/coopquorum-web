// The only module that talks to Stellar RPC. Screens use the `TreasuryApi`
// interface, never the SDK, so end-to-end tests can swap in a mock.
//
// Reads are simulations from a throwaway source account: they cost nothing
// and need no wallet. Writes load the member's account, let RPC simulate and
// assemble the transaction (fees, footprint and the member's auth entry, which
// is satisfied by being the source account), ask the wallet to sign, submit
// and wait for the result.

import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import type { AppConfig } from "./config";
import { contractErrorCode } from "./contract-errors";
import {
  type Proposal,
  type ProposalKind,
  type ProposalStatus,
  type TreasuryConfig,
  decodeAddress,
  decodeAddressList,
  decodeBool,
  decodeConfig,
  decodeI128,
  decodeProposal,
  decodeStatus,
  decodeU64,
} from "./treasury";

/** Signs a transaction envelope (base64 XDR) and returns the signed one. */
export type SignTransaction = (txXdr: string, opts: { networkPassphrase: string; address: string }) => Promise<string>;

export interface Signer {
  address: string;
  signTransaction: SignTransaction;
}

export interface PaidEvent {
  to: string;
  id: bigint;
  amount: bigint;
  ledger: number;
  closedAt: Date;
}

export interface VotedEvent {
  id: bigint;
  member: string;
  support: boolean;
  viaSms: boolean;
}

/** A call to test against the contract's rules; see `TreasuryApi.refusal`. */
export type Attempt = { call: "execute" | "vote"; id: bigint };

export interface TxResult {
  hash: string;
  /** The contract function's return value, decoded with `scValToNative`. */
  value: unknown;
}

export interface TreasuryApi {
  balance(): Promise<bigint>;
  config(): Promise<TreasuryConfig>;
  members(): Promise<string[]>;
  isMember(address: string): Promise<boolean>;
  duesPaid(address: string): Promise<bigint>;
  hasPhone(address: string): Promise<boolean>;
  nextProposalId(): Promise<bigint>;
  proposal(id: bigint): Promise<Proposal>;
  status(id: bigint): Promise<ProposalStatus>;
  hasVoted(id: bigint, member: string): Promise<boolean>;
  /** Recent `paid` events, newest first, within the RPC's event retention. */
  recentPayments(): Promise<PaidEvent[]>;
  /**
   * `voted` events for one proposal, within the RPC's event retention. Pass
   * the proposal's `createdAt` to scan only from then.
   */
  votes(id: bigint, createdAt?: bigint): Promise<VotedEvent[]>;
  /** The ledger's current time, which is what the contract compares against. */
  now(): Promise<bigint>;
  /**
   * Simulates a call from a throwaway account that is not a member, and
   * returns the contract error code that refuses it, or null if the contract
   * would allow it. Nothing is signed or sent.
   */
  refusal(attempt: Attempt): Promise<number | null>;

  payDues(signer: Signer, amount: bigint): Promise<TxResult>;
  propose(signer: Signer, kind: ProposalKind, descriptionHash: string): Promise<bigint>;
  vote(signer: Signer, id: bigint, support: boolean): Promise<TxResult>;
  cancel(signer: Signer, id: bigint): Promise<TxResult>;
  execute(signer: Signer, id: bigint): Promise<TxResult>;
  registerPhone(signer: Signer, phoneHash: string): Promise<TxResult>;
  unregisterPhone(signer: Signer): Promise<TxResult>;
}

/** A failure the screens can show: a contract error code, or a network problem. */
export class StellarError extends Error {
  constructor(
    message: string,
    readonly contractCode?: number,
  ) {
    super(message);
  }
}

/** The wallet declined or failed to sign; nothing was sent. */
export class WalletRejectedError extends StellarError {
  readonly walletRejected = true;
  constructor() {
    super("The wallet did not sign.");
  }
}

// ---- ScVal encoding (exported for tests) ----------------------------------

const sym = (s: string) => xdr.ScVal.scvSymbol(s);
const u32 = (n: number) => xdr.ScVal.scvU32(n);
const u64 = (n: bigint) => nativeToScVal(n, { type: "u64" });
const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
const addr = (a: string) => new Address(a).toScVal();

function bytes32(hex: string): xdr.ScVal {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new StellarError("Expected 32 bytes as lowercase hex.");
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return xdr.ScVal.scvBytes(out as unknown as Buffer);
}

/** Struct fields must be sorted by key, as the host requires for maps. */
function struct(fields: Record<string, xdr.ScVal>): xdr.ScVal {
  return xdr.ScVal.scvMap(
    Object.keys(fields)
      .sort()
      .map((k) => new xdr.ScMapEntry({ key: sym(k), val: fields[k]! })),
  );
}

export function encodeConfig(c: TreasuryConfig): xdr.ScVal {
  return struct({
    approval_bps: u32(c.approvalBps),
    delay_secs: u64(c.delaySecs),
    quorum_bps: u32(c.quorumBps),
    relay: c.relay ? addr(c.relay) : xdr.ScVal.scvVoid(),
    voting_secs: u64(c.votingSecs),
  });
}

export function encodeKind(k: ProposalKind): xdr.ScVal {
  switch (k.type) {
    case "Payment":
      return xdr.ScVal.scvVec([sym("Payment"), addr(k.to), i128(k.amount)]);
    case "AddMember":
    case "RemoveMember":
      return xdr.ScVal.scvVec([sym(k.type), addr(k.member)]);
    case "ChangeConfig":
      return xdr.ScVal.scvVec([sym("ChangeConfig"), encodeConfig(k.config)]);
  }
}

// ---- RPC implementation ---------------------------------------------------

const POLL_MS = 1_000;
/** Testnet RPC keeps 120_960 ledgers of events (7 days); stay inside that. */
const EVENT_RETENTION_LEDGERS = 120_000;
/** Ledgers close at least every 5 seconds; used to bound a scan by time. */
const SECS_PER_LEDGER_MIN = 4;
const EVENT_PAGE = 200;
/** RPC scans 10_000 ledgers per request, so 13 pages cover the retention. */
const EVENT_MAX_PAGES = 14;

/** The ledger a getEvents cursor points at (the high 32 bits of its TOID). */
export function cursorLedger(cursor: string): number {
  const toid = cursor.split("-")[0];
  if (!toid || !/^\d+$/.test(toid)) return Number.MAX_SAFE_INTEGER;
  return Number(BigInt(toid) >> 32n);
}
const POLL_LIMIT = 30;

function describe(error: unknown): StellarError {
  if (error instanceof StellarError) return error;
  const code = contractErrorCode(error);
  if (code !== undefined) return new StellarError(`Contract error ${code}`, code);
  const text = error instanceof Error ? error.message : String(error);
  return new StellarError(text);
}

export function createTreasuryApi(config: AppConfig, server?: rpc.Server): TreasuryApi {
  const treasuryId = config.treasuryId;
  if (!treasuryId) throw new StellarError("NEXT_PUBLIC_TREASURY_ID is not set.");
  const contract = new Contract(treasuryId);
  const rpcServer =
    server ?? new rpc.Server(config.rpcUrl, { allowHttp: config.rpcUrl.startsWith("http://") });
  const passphrase = config.networkPassphrase;
  // Any well-formed account works as the source of a read-only simulation.
  const reader = new Account(Keypair.random().publicKey(), "0");

  async function read(method: string, ...args: xdr.ScVal[]): Promise<unknown> {
    const tx = new TransactionBuilder(reader, { fee: BASE_FEE, networkPassphrase: passphrase })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();
    let sim: rpc.Api.SimulateTransactionResponse;
    try {
      sim = await rpcServer.simulateTransaction(tx);
    } catch (e) {
      throw new StellarError(`Can't reach the network: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (rpc.Api.isSimulationError(sim)) throw describe(sim.error);
    if (!sim.result) throw new StellarError(`${method} returned nothing`);
    return scValToNative(sim.result.retval);
  }

  async function write(signer: Signer, method: string, ...args: xdr.ScVal[]): Promise<TxResult> {
    try {
      const source = await rpcServer.getAccount(signer.address);
      const built = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: passphrase })
        .addOperation(contract.call(method, ...args))
        .setTimeout(120)
        .build();
      const prepared = await rpcServer.prepareTransaction(built);
      let signedXdr: string;
      try {
        signedXdr = await signer.signTransaction(prepared.toXDR(), {
          networkPassphrase: passphrase,
          address: signer.address,
        });
      } catch {
        throw new WalletRejectedError();
      }
      const signed = TransactionBuilder.fromXDR(signedXdr, passphrase);
      const sent = await rpcServer.sendTransaction(signed);
      if (sent.status === "ERROR") {
        throw new StellarError("The network rejected the transaction. Check your balance for fees and try again.");
      }
      for (let i = 0; i < POLL_LIMIT; i++) {
        const got = await rpcServer.getTransaction(sent.hash);
        if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) {
          return { hash: sent.hash, value: got.returnValue ? scValToNative(got.returnValue) : undefined };
        }
        if (got.status === rpc.Api.GetTransactionStatus.FAILED) {
          throw new StellarError("The transaction failed on the network.");
        }
        await new Promise((r) => setTimeout(r, POLL_MS));
      }
      throw new StellarError(`No result for transaction ${sent.hash} yet. Check it again in a minute.`);
    } catch (e) {
      throw describe(e);
    }
  }

  /**
   * Events of one kind, oldest first. A topic filter must have one segment per
   * topic, so `segments` is the event's topic count after the name;
   * unspecified segments match anything. RPC scans a limited ledger range per
   * request and returns a cursor, so this pages until it reaches the latest
   * ledger. `sinceSecs` (a ledger timestamp) narrows the scan when the caller
   * knows when the events can have started.
   */
  async function events(topic: string, segments: number, extra: xdr.ScVal[] = [], sinceSecs?: bigint) {
    const latest = await rpcServer.getLatestLedger();
    let back = EVENT_RETENTION_LEDGERS;
    if (sinceSecs !== undefined && /^\d+$/.test(latest.closeTime)) {
      const ago = BigInt(latest.closeTime) - sinceSecs;
      back = Math.min(back, Number(ago > 0n ? ago : 0n) / SECS_PER_LEDGER_MIN + 100);
    }
    const startLedger = Math.max(1, latest.sequence - Math.ceil(back));
    const rest = extra.map((v) => v.toXDR("base64"));
    while (rest.length < segments) rest.push("*");
    const filters: rpc.Api.EventFilter[] = [
      { type: "contract", contractIds: [treasuryId!], topics: [[sym(topic).toXDR("base64"), ...rest]] },
    ];
    const found: rpc.Api.EventResponse[] = [];
    let page = await rpcServer.getEvents({ startLedger, filters, limit: EVENT_PAGE });
    for (let pages = 1; ; pages++) {
      found.push(...page.events);
      const reached = cursorLedger(page.cursor) >= page.latestLedger;
      if ((page.events.length < EVENT_PAGE && reached) || pages >= EVENT_MAX_PAGES) break;
      page = await rpcServer.getEvents({ cursor: page.cursor, filters, limit: EVENT_PAGE });
    }
    return found;
  }

  return {
    balance: async () => decodeI128(await read("balance"), "balance"),
    config: async () => decodeConfig(await read("config")),
    members: async () => decodeAddressList(await read("members")),
    isMember: async (a) => decodeBool(await read("is_member", addr(a)), "is_member"),
    duesPaid: async (a) => decodeI128(await read("dues_paid", addr(a)), "dues_paid"),
    hasPhone: async (a) => (await read("phone_hash", addr(a))) != null,
    nextProposalId: async () => decodeU64(await read("next_proposal_id"), "next_proposal_id"),
    proposal: async (id) => decodeProposal(await read("proposal", u64(id))),
    status: async (id) => decodeStatus(await read("status", u64(id))),
    hasVoted: async (id, m) => decodeBool(await read("has_voted", u64(id), addr(m)), "has_voted"),
    now: async () => {
      const latest = await rpcServer.getLatestLedger();
      return /^\d+$/.test(latest.closeTime) ? BigInt(latest.closeTime) : BigInt(Math.floor(Date.now() / 1000));
    },
    refusal: async ({ call, id }) => {
      const args = call === "vote" ? [addr(reader.accountId()), u64(id), xdr.ScVal.scvBool(true)] : [u64(id)];
      try {
        await read(call, ...args);
        return null;
      } catch (e) {
        if (e instanceof StellarError && e.contractCode !== undefined) return e.contractCode;
        throw e;
      }
    },
    recentPayments: async () => {
      const evs = await events("paid", 1);
      return evs
        .map((e) => {
          const data = scValToNative(e.value) as { id: unknown; amount: unknown };
          return {
            to: decodeAddress(scValToNative(e.topic[1]!), "to"),
            id: decodeU64(data.id, "id"),
            amount: decodeI128(data.amount, "amount"),
            ledger: e.ledger,
            closedAt: new Date(e.ledgerClosedAt),
          };
        })
        .reverse();
    },
    votes: async (id, createdAt) => {
      const evs = await events("voted", 2, [u64(id)], createdAt);
      return evs.map((e) => {
        const data = scValToNative(e.value) as { support: unknown; via_sms: unknown };
        return {
          id: decodeU64(scValToNative(e.topic[1]!), "id"),
          member: decodeAddress(scValToNative(e.topic[2]!), "member"),
          support: decodeBool(data.support, "support"),
          viaSms: decodeBool(data.via_sms, "via_sms"),
        };
      });
    },

    payDues: (s, amount) => write(s, "pay_dues", addr(s.address), i128(amount)),
    propose: async (s, kind, hash) => {
      const res = await write(s, "propose", addr(s.address), encodeKind(kind), bytes32(hash));
      return decodeU64(res.value, "proposal id");
    },
    vote: (s, id, support) => write(s, "vote", addr(s.address), u64(id), xdr.ScVal.scvBool(support)),
    cancel: (s, id) => write(s, "cancel", addr(s.address), u64(id)),
    execute: (s, id) => write(s, "execute", u64(id)),
    registerPhone: (s, hash) => write(s, "register_phone", addr(s.address), bytes32(hash)),
    unregisterPhone: (s) => write(s, "unregister_phone", addr(s.address)),
  };
}
