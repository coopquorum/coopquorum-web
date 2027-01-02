import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { MemberList } from "@/components/MemberList";
import { ProposalDetail } from "@/components/ProposalDetail";
import { ProposalList } from "@/components/ProposalList";
import { TryRules } from "@/components/TryRules";
import { canonicalJson } from "@/lib/descriptions";
import { createMockPhoneHasher } from "@/lib/mock-services";
import { MOCK_MEMBERS, createMockTreasuryApi } from "@/lib/mock-treasury";
import { httpDescriptionStore } from "@/lib/services";
import type { TreasuryApi } from "@/lib/stellar";
import { StaticTreasuryProvider } from "@/lib/treasury-context";
import { StaticWalletProvider } from "@/lib/wallet";

const NOW = 1_800_000_000n;
let api: TreasuryApi;

function show(ui: React.ReactNode) {
  const services = { api, store: httpDescriptionStore("https://bot.example.org"), phone: createMockPhoneHasher() };
  const noWallet = {
    ready: true,
    address: null,
    connecting: false,
    error: null,
    connect: async () => undefined,
    mockAccounts: null,
    connectAs: () => undefined,
    disconnect: () => undefined,
    signer: null,
  };
  return render(
    <StaticTreasuryProvider services={services}>
      <StaticWalletProvider value={noWallet}>{ui}</StaticWalletProvider>
    </StaticTreasuryProvider>,
  );
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_STELLAR_NETWORK", "testnet");
  vi.stubEnv("NEXT_PUBLIC_STELLAR_RPC_URL", "https://soroban-testnet.stellar.org");
  vi.stubEnv("NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE", "Test SDF Network ; September 2015");
  vi.stubEnv("NEXT_PUBLIC_ASSET_CODE", "XLM");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://bot.example.org");
  api = createMockTreasuryApi({ now: () => NOW });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Home", () => {
  it("shows the balance, members, open proposals, rules and payments", async () => {
    show(<Home />);
    expect((await screen.findByTestId("balance")).textContent).toBe("3,450 XLM");
    expect(screen.getByText("4 members")).toBeTruthy();
    expect(screen.getByText("1 proposal open for voting")).toBeTruthy();
    expect(screen.getByText(/Proposals need 50% of members to vote and 60% of votes to be yes/)).toBeTruthy();
    const payments = await screen.findByText("Proposal 0");
    expect(payments.closest("li")?.textContent).toContain("400 XLM");
    expect(screen.getByText("Network: testnet")).toBeTruthy();
  });

  it("offers a retry when the network fails", async () => {
    const failing = { ...api, balance: vi.fn().mockRejectedValueOnce(new Error("fetch failed")).mockResolvedValue(1n) };
    api = failing;
    show(<Home />);
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getAllByRole("alert")[0]!.textContent).toMatch(/Can't reach the network/);
    fireEvent.click(retry);
    expect((await screen.findByTestId("balance")).textContent).toBe("0.0000001 XLM");
  });
});

describe("TryRules", () => {
  it("shows the contract refusing, and reads the balance again", async () => {
    const balance = vi.spyOn(api, "balance");
    show(<TryRules />);
    const go = await screen.findByRole("button", { name: "Try it", description: "Collect a payment members didn't approve" });
    expect(screen.getByText(/^Proposal 2: Add GC7R…Y7IG as a member. Voting, with 2 of 4 voted.$/)).toBeTruthy();
    fireEvent.click(go);
    expect(await screen.findByText("Refused")).toBeTruthy();
    expect(screen.getByText("Voting is still open. It can be carried out once voting ends.")).toBeTruthy();
    expect(screen.getByText("execute on proposal 2 returned VotingNotEnded")).toBeTruthy();
    expect(screen.getByText("In the treasury, read again after your try")).toBeTruthy();
    await waitFor(() => expect(balance).toHaveBeenCalledTimes(2));
  });

  it("never claims a refusal it did not get", async () => {
    api = { ...api, refusal: vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("fetch failed")) };
    show(<TryRules />);
    fireEvent.click((await screen.findAllByRole("button", { name: "Try it" }))[0]!);
    expect(await screen.findByText("The contract would allow this one right now.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try it again" }));
    expect(await screen.findByText(/Can't reach the network/)).toBeTruthy();
    expect(screen.queryByText("Refused")).toBeNull();
  });
});

describe("ProposalList", () => {
  it("shows voting proposals first and switches tabs", async () => {
    show(<ProposalList />);
    const voting = await screen.findByRole("tab", { name: "Voting (1)" });
    expect(voting.getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByText(/^Add GC7R…Y7IG as a member$/)).toBeTruthy();
    expect(screen.getByText(/Voting ends in 1 day 18 hours/)).toBeTruthy();
    expect(screen.getByText(/2 of 4 voted/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Passed (1)" }));
    expect(await screen.findByText("Pay 120 XLM to GC7R…Y7IG")).toBeTruthy();
    expect(screen.getByText(/Can be carried out in 10 hours/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Closed (1)" }));
    const row = (await screen.findByText("Pay 400 XLM to GC7R…Y7IG")).closest("a")!;
    expect(within(row).getByText("Carried out")).toBeTruthy();
    expect(row.getAttribute("href")).toBe("/proposal?id=0");
  });
});

describe("ProposalDetail", () => {
  it("shows the tally, effect, dates and SMS votes; refuses a mismatched description", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(canonicalJson({ title: "Not what was proposed", body: "x" }), { status: 200 })),
    );
    show(<ProposalDetail id={2n} />);
    expect(await screen.findByText("Add GC7R…Y7IG as a member")).toBeTruthy();
    expect(screen.getByText(/If this passes, GC7R…Y7IG becomes a member/)).toBeTruthy();
    expect(screen.getByText("Turnout: 2 of 4 members (50%). Needs 50%.")).toBeTruthy();
    expect(screen.getByText("Yes: 1 of 2 votes (50%). Needs 60%.")).toBeTruthy();
    expect(screen.getByText("With the votes so far, this proposal does not pass.")).toBeTruthy();
    expect(await screen.findByText("Voted by SMS")).toBeTruthy();
    expect(await screen.findByText(/does not match what was proposed/)).toBeTruthy();
    expect(screen.queryByText("Not what was proposed")).toBeNull();
  });

  it("shows a description that matches its hash", async () => {
    const description = { title: "Buy maize seed", body: "From the Kano supplier." };
    const hash = await (await import("@/lib/descriptions")).descriptionHash(description);
    api = {
      ...api,
      proposal: async (id) => ({ ...(await createMockTreasuryApi({ now: () => NOW }).proposal(id)), descriptionHash: hash }),
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(canonicalJson(description), { status: 200 })));
    show(<ProposalDetail id={1n} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Buy maize seed" })).toBeTruthy();
    expect(screen.getByText("From the Kano supplier.")).toBeTruthy();
  });

  it("says when a proposal does not exist", async () => {
    show(<ProposalDetail id={42n} />);
    expect((await screen.findByRole("alert")).textContent).toBe("There is no proposal with this number.");
  });
});

describe("MemberList", () => {
  it("lists dues and SMS status and filters by address", async () => {
    show(<MemberList />);
    expect(await screen.findByText("4 of 4 members")).toBeTruthy();
    expect(screen.getAllByText("Phone registered")).toHaveLength(1);
    expect(screen.getByText("1,500 XLM")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by address" }), {
      target: { value: MOCK_MEMBERS[2].slice(-6).toLowerCase() },
    });
    expect(screen.getByText("1 of 4 members")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nobody" } });
    expect(screen.getByText("No member matches that address.")).toBeTruthy();
  });
});
