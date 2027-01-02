// @vitest-environment node
import { Account, Keypair, nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import type { AppConfig } from "./config";
import { StellarError, createTreasuryApi, cursorLedger } from "./stellar";

const TREASURY = "CD7Q44I7BD4OEF3VL5HI23CD4V54VBESI6Y5FZZ6DRU7QGJ4IPGVSRLU";
const config: AppConfig = {
  network: "testnet",
  rpcUrl: "https://rpc.example.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  treasuryId: TREASURY,
  assetCode: "XLM",
  assetDecimals: 7,
  apiUrl: undefined,
};
const member = Keypair.random();

type Fake = Partial<Record<keyof rpc.Server, unknown>>;

function api(fake: Fake) {
  return createTreasuryApi(config, fake as unknown as rpc.Server);
}

const cursorAt = (ledger: number) => `${(BigInt(ledger) << 32n).toString().padStart(19, "0")}-4294967295`;

function simulated(retval: xdr.ScVal) {
  return vi.fn(async () => ({ result: { retval }, latestLedger: 1 }));
}

describe("reads", () => {
  it("simulates the view and decodes its value", async () => {
    const simulateTransaction = simulated(nativeToScVal(1_000_000_000n, { type: "i128" }));
    await expect(api({ simulateTransaction }).balance()).resolves.toBe(1_000_000_000n);
    expect(simulateTransaction).toHaveBeenCalledOnce();
  });

  it("turns a contract error into its code", async () => {
    const simulateTransaction = vi.fn(async () => ({
      error: "HostError: Error(Contract, #5)\n\nEvent log (newest first): ...",
      latestLedger: 1,
    }));
    await expect(api({ simulateTransaction }).proposal(99n)).rejects.toMatchObject({ contractCode: 5 });
  });

  it("reports an unreachable network", async () => {
    const simulateTransaction = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    await expect(api({ simulateTransaction }).config()).rejects.toThrow(/Can't reach the network/);
  });

  it("reports a phone as registered when the view returns a hash", async () => {
    const some = simulated(xdr.ScVal.scvBytes(Buffer.alloc(32, 7)));
    const none = simulated(xdr.ScVal.scvVoid());
    await expect(api({ simulateTransaction: some }).hasPhone(member.publicKey())).resolves.toBe(true);
    await expect(api({ simulateTransaction: none }).hasPhone(member.publicKey())).resolves.toBe(false);
  });

  it("returns the code that refuses an attempt, or null when it is allowed", async () => {
    const refused = vi.fn(async () => ({ error: "HostError: Error(Contract, #11)", latestLedger: 1 }));
    await expect(api({ simulateTransaction: refused }).refusal({ call: "execute", id: 3n })).resolves.toBe(11);
    const allowed = simulated(xdr.ScVal.scvVoid());
    await expect(api({ simulateTransaction: allowed }).refusal({ call: "vote", id: 3n })).resolves.toBeNull();
  });

  it("does not report a network or unknown failure as a refusal", async () => {
    const down = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    await expect(api({ simulateTransaction: down }).refusal({ call: "execute", id: 3n })).rejects.toThrow(/network/);
    const trapped = vi.fn(async () => ({ error: "HostError: Error(WasmVm, InvalidAction)", latestLedger: 1 }));
    await expect(api({ simulateTransaction: trapped }).refusal({ call: "execute", id: 3n })).rejects.toThrow(StellarError);
  });

  it("requires a treasury id", () => {
    expect(() => createTreasuryApi({ ...config, treasuryId: undefined })).toThrow(StellarError);
  });
});

describe("writes", () => {
  function writer(returnValue: xdr.ScVal, status: string = rpc.Api.GetTransactionStatus.SUCCESS) {
    return {
      getAccount: vi.fn(async (a: string) => new Account(a, "41")),
      prepareTransaction: vi.fn(async (tx: unknown) => tx),
      sendTransaction: vi.fn(async () => ({ status: "PENDING", hash: "ab".repeat(32) })),
      getTransaction: vi.fn(async () => ({ status, returnValue })),
    };
  }

  it("prepares, signs with the member's wallet, submits and returns the proposal id", async () => {
    const fake = writer(nativeToScVal(4n, { type: "u64" }));
    const signTransaction = vi.fn(async (txXdr: string) => txXdr);
    const id = await api(fake).propose(
      { address: member.publicKey(), signTransaction },
      { type: "AddMember", member: Keypair.random().publicKey() },
      "e1c4166fdf58c9796f4d39dd97706bd85fc517f122043ebb1242978f83c27b58",
    );
    expect(id).toBe(4n);
    expect(fake.getAccount).toHaveBeenCalledWith(member.publicKey());
    expect(signTransaction).toHaveBeenCalledWith(expect.any(String), {
      networkPassphrase: config.networkPassphrase,
      address: member.publicKey(),
    });
    expect(fake.sendTransaction).toHaveBeenCalledOnce();
  });

  it("maps a contract error from preparation", async () => {
    const fake = {
      ...writer(xdr.ScVal.scvVoid()),
      prepareTransaction: vi.fn(async () => {
        throw new Error("simulation failed: HostError: Error(Contract, #7)");
      }),
    };
    const signTransaction = vi.fn(async (x: string) => x);
    await expect(
      api(fake).vote({ address: member.publicKey(), signTransaction }, 0n, true),
    ).rejects.toMatchObject({ contractCode: 7 });
    expect(signTransaction).not.toHaveBeenCalled();
  });

  it("reports a failed transaction", async () => {
    const fake = writer(xdr.ScVal.scvVoid(), rpc.Api.GetTransactionStatus.FAILED);
    await expect(
      api(fake).execute({ address: member.publicKey(), signTransaction: async (x) => x }, 0n),
    ).rejects.toThrow(/failed on the network/);
  });

  it("refuses a description hash that is not hex", async () => {
    await expect(
      api(writer(xdr.ScVal.scvVoid())).propose(
        { address: member.publicKey(), signTransaction: async (x) => x },
        { type: "AddMember", member: member.publicKey() },
        "not-a-hash",
      ),
    ).rejects.toThrow(/32 bytes/);
  });
});

describe("events", () => {
  it("filters `voted` by name and proposal id with a wildcard member", async () => {
    const getEvents = vi.fn(async () => ({
      events: [
        {
          topic: [
            xdr.ScVal.scvSymbol("voted"),
            nativeToScVal(3n, { type: "u64" }),
            nativeToScVal(member.publicKey(), { type: "address" }),
          ],
          value: nativeToScVal({ support: true, via_sms: true }),
          ledger: 10,
          ledgerClosedAt: "2026-11-30T15:00:00Z",
        },
      ],
      cursor: cursorAt(500_000),
      latestLedger: 500_000,
    }));
    const getLatestLedger = vi.fn(async () => ({ sequence: 500_000, closeTime: "1796056220" }));
    const votes = await api({ getEvents, getLatestLedger }).votes(3n);
    expect(votes).toEqual([{ id: 3n, member: member.publicKey(), support: true, viaSms: true }]);
    const request = (getEvents.mock.calls[0] as unknown as [{ startLedger: number; filters: { topics: string[][] }[] }])[0];
    expect(request.startLedger).toBe(380_000);
    expect(request.filters[0]!.topics[0]).toEqual([
      xdr.ScVal.scvSymbol("voted").toXDR("base64"),
      nativeToScVal(3n, { type: "u64" }).toXDR("base64"),
      "*",
    ]);
  });

  it("pages with the cursor until it reaches the latest ledger", async () => {
    const pages = [380_000 + 10_000, 380_000 + 20_000, 500_000];
    const getEvents = vi.fn(async () => {
      const ledger = pages.shift()!;
      return { events: [], cursor: cursorAt(ledger), latestLedger: 500_000 };
    });
    const getLatestLedger = vi.fn(async () => ({ sequence: 500_000, closeTime: "1796056220" }));
    await api({ getEvents, getLatestLedger }).recentPayments();
    expect(getEvents).toHaveBeenCalledTimes(3);
    expect((getEvents.mock.calls[1] as unknown as [{ cursor: string }])[0].cursor).toBe(cursorAt(390_000));
  });

  it("scans only from the proposal's creation when given", async () => {
    const getEvents = vi.fn(async () => ({ events: [], cursor: cursorAt(500_000), latestLedger: 500_000 }));
    const getLatestLedger = vi.fn(async () => ({ sequence: 500_000, closeTime: "1796056220" }));
    await api({ getEvents, getLatestLedger }).votes(0n, 1796056220n - 4_000n);
    // 4_000 s at no more than one ledger per 4 s, plus a 100-ledger margin.
    expect((getEvents.mock.calls[0] as unknown as [{ startLedger: number }])[0].startLedger).toBe(500_000 - 1_100);
  });

  it("decodes the ledger from a cursor", () => {
    expect(cursorLedger(cursorAt(5_895_977))).toBe(5_895_977);
    expect(cursorLedger("0025323032687935487-4294967295")).toBe(5_895_977);
    expect(cursorLedger("garbage")).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("reads the ledger's close time as now", async () => {
    const getLatestLedger = vi.fn(async () => ({ sequence: 1, closeTime: "1796056220" }));
    await expect(api({ getLatestLedger }).now()).resolves.toBe(1796056220n);
  });
});
