import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateProposal, buildKind } from "@/components/CreateProposal";
import { DuesCard } from "@/components/DuesCard";
import { Onboarding } from "@/components/Onboarding";
import { ProposalDetail } from "@/components/ProposalDetail";
import { MOCK_ONBOARDING_CODE, createMockDescriptionStore, createMockPhoneHasher } from "@/lib/mock-services";
import { MOCK_DESCRIPTIONS, MOCK_MEMBERS, MOCK_SUPPLIER, type MockTreasuryApi, createMockTreasuryApi } from "@/lib/mock-treasury";
import { StaticTreasuryProvider } from "@/lib/treasury-context";
import { MOCK_OUTSIDER, StaticWalletProvider, type WalletValue } from "@/lib/wallet";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

let now = 1_800_000_000n;
let api: MockTreasuryApi;

function wallet(address: string | null, sign: (x: string) => Promise<string> = async (x) => x): WalletValue {
  return {
    ready: true,
    address,
    connecting: false,
    error: null,
    connect: async () => undefined,
    mockAccounts: null,
    connectAs: () => undefined,
    disconnect: () => undefined,
    signer: address ? { address, signTransaction: sign } : null,
  };
}

function show(ui: React.ReactNode, as: string | null = MOCK_MEMBERS[0]) {
  const services = {
    api,
    store: createMockDescriptionStore(MOCK_DESCRIPTIONS.map(({ title, body }) => ({ title, body }))),
    phone: createMockPhoneHasher(),
  };
  return render(
    <StaticTreasuryProvider services={services}>
      <StaticWalletProvider value={wallet(as)}>{ui}</StaticWalletProvider>
    </StaticTreasuryProvider>,
  );
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_STELLAR_NETWORK", "testnet");
  vi.stubEnv("NEXT_PUBLIC_STELLAR_RPC_URL", "https://soroban-testnet.stellar.org");
  vi.stubEnv("NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE", "Test SDF Network ; September 2015");
  vi.stubEnv("NEXT_PUBLIC_ASSET_CODE", "XLM");
  now = 1_800_000_000n;
  api = createMockTreasuryApi({ now: () => now });
  push.mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("DuesCard", () => {
  it("shows dues paid and pays more", async () => {
    const onPaid = vi.fn();
    show(<DuesCard onPaid={onPaid} />);
    expect((await screen.findByText(/You have paid/)).textContent).toBe("You have paid 1,500 XLM in dues.");
    fireEvent.change(screen.getByRole("textbox", { name: "Amount (XLM)" }), { target: { value: "25.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Pay 25.5 XLM" }));
    expect(await screen.findByText("Done. It is recorded on the treasury.")).toBeTruthy();
    expect(await api.duesPaid(MOCK_MEMBERS[0])).toBe(15_255_000_000n);
    expect(onPaid).toHaveBeenCalled();
  });

  it("rejects too many decimals and says when the wallet is not a member", async () => {
    show(<DuesCard onPaid={() => undefined} />);
    fireEvent.change(await screen.findByRole("textbox", { name: "Amount (XLM)" }), { target: { value: "1.123456789" } });
    expect(screen.getByText(/at most 7 decimals/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Pay dues" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    show(<DuesCard onPaid={() => undefined} />, MOCK_OUTSIDER);
    expect(await screen.findByText("This wallet is not a member of the co-op.")).toBeTruthy();
  });
});

describe("ProposalActions", () => {
  it("lets an eligible member vote once", async () => {
    show(<ProposalDetail id={2n} />, MOCK_MEMBERS[1]);
    fireEvent.click(await screen.findByRole("button", { name: "Vote yes" }));
    expect(await screen.findByText("You have voted on this proposal.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Vote yes" })).toBeNull();
    expect((await api.proposal(2n)).yes).toBe(2);
  });

  it("shows the contract's reason when a write fails, and the wallet refusing", async () => {
    show(<ProposalDetail id={2n} />, MOCK_MEMBERS[3]);
    const failing = vi.spyOn(api, "vote").mockRejectedValueOnce(Object.assign(new Error("x"), { contractCode: 20 }));
    fireEvent.click(await screen.findByRole("button", { name: "Vote no" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "You joined after this proposal was made, so you cannot vote on it.",
    );
    failing.mockRejectedValueOnce(Object.assign(new Error("x"), { walletRejected: true }));
    fireEvent.click(screen.getByRole("button", { name: "Vote no" }));
    expect(await screen.findByText("The wallet did not sign. Nothing was sent.")).toBeTruthy();
  });

  it("waits for the delay, then carries out the payment", async () => {
    show(<ProposalDetail id={1n} />, MOCK_MEMBERS[3]);
    expect(await screen.findByText("It can be carried out in 10 hours.")).toBeTruthy();
    cleanup();
    now += 10n * 3_600n;
    show(<ProposalDetail id={1n} />, MOCK_MEMBERS[3]);
    fireEvent.click(await screen.findByRole("button", { name: "Pay 120 XLM to GC7R…Y7IG" }));
    expect(await screen.findByText("Carried out")).toBeTruthy();
    expect(await api.balance()).toBe(3_330n * 10_000_000n);
  });

  it("lets the proposer cancel after confirming", async () => {
    show(<ProposalDetail id={2n} />, MOCK_MEMBERS[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel this proposal" }));
    expect(screen.getByText("Cancel proposal 2? This cannot be undone.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel this proposal" }));
    expect(await screen.findByText("Cancelled")).toBeTruthy();
  });

  it("asks for a wallet when none is connected", async () => {
    show(<ProposalDetail id={2n} />, null);
    expect(await screen.findByText("Connect your wallet to do this.")).toBeTruthy();
  });
});

describe("CreateProposal", () => {
  it("validates, reviews, stores the description and proposes", async () => {
    show(<CreateProposal />);
    fireEvent.change(await screen.findByRole("textbox", { name: "Recipient address (G…)" }), {
      target: { value: "GNOPE" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Amount (XLM)" }), { target: { value: "75" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Buy fertiliser" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Description/ }), { target: { value: "Ten bags of NPK." } });
    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Enter a Stellar address/);

    fireEvent.change(screen.getByRole("textbox", { name: "Recipient address (G…)" }), {
      target: { value: MOCK_SUPPLIER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    expect((await screen.findByTestId("review-effect")).textContent).toBe(
      "If this passes, the treasury pays 75 XLM to GC7R…Y7IG.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Sign and submit" }));
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/proposal?id=3"));
    const p = await api.proposal(3n);
    expect(p.kind).toEqual({ type: "Payment", to: MOCK_SUPPLIER, amount: 750_000_000n });
  });

  it("refuses non-members", async () => {
    show(<CreateProposal />, MOCK_OUTSIDER);
    expect((await screen.findByRole("alert")).textContent).toBe("This wallet is not a member of the co-op.");
  });
});

describe("buildKind", () => {
  const base = {
    recipient: "",
    amount: "",
    member: "",
    quorum: "50",
    approval: "60",
    votingHours: "48",
    delayHours: "12",
    relay: "",
    title: "t",
    body: "b",
  };

  it("builds a rules change in basis points and seconds", () => {
    expect(buildKind("ChangeConfig", { ...base, quorum: "33.33" }, 7)).toEqual({
      type: "ChangeConfig",
      config: { quorumBps: 3333, approvalBps: 6000, votingSecs: 172_800n, delaySecs: 43_200n, relay: null },
    });
  });

  it.each([
    [{ approval: "50" }, "Approval must be more than 50%."],
    [{ quorum: "0" }, /percentage/],
    [{ quorum: "100.5" }, /percentage/],
    [{ votingHours: "1.5" }, "Enter a whole number of hours."],
    [{ relay: "GBAD" }, /Stellar address/],
  ])("rejects %j", (patch, message) => {
    const out = buildKind("ChangeConfig", { ...base, ...patch }, 7);
    expect(typeof out).toBe("string");
    expect(out).toMatch(message);
  });
});

describe("Onboarding", () => {
  it("checks the code and number, then registers and unregisters the phone", async () => {
    show(<Onboarding />, MOCK_MEMBERS[1]);
    const code = await screen.findByLabelText("Onboarding code");
    fireEvent.change(code, { target: { value: "wrong" } });
    fireEvent.change(screen.getByLabelText("Phone number, with country code"), { target: { value: "+234 803 123 4567" } });
    fireEvent.click(screen.getByRole("button", { name: "Check number" }));
    expect((await screen.findByRole("alert")).textContent).toBe("That onboarding code is wrong.");

    fireEvent.change(code, { target: { value: MOCK_ONBOARDING_CODE } });
    fireEvent.click(screen.getByRole("button", { name: "Check number" }));
    expect(await screen.findByText("Ask the member: does their number end in 4567?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Register phone ending 4567" }));
    expect(await screen.findByText("Phone ending 4567 can now vote by SMS.")).toBeTruthy();
    expect(await api.hasPhone(MOCK_MEMBERS[1])).toBe(true);

    fireEvent.click(await screen.findByRole("button", { name: "Unregister this member's phone" }));
    expect(await screen.findByText(/The phone is unregistered/)).toBeTruthy();
    expect(await api.hasPhone(MOCK_MEMBERS[1])).toBe(false);
  });
});
