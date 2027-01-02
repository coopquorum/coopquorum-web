// One test per main user flow, against the mock build (see
// playwright.config.ts). Mock state lives in the page, so each test stays in
// one page load and moves between screens by links.

import { type Page, expect, test } from "@playwright/test";

const HOUR = 3_600;

async function connectAs(page: Page, account: string) {
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: new RegExp(`^${account}`) }).click();
}

/** Moves the mock treasury's clock forward. */
async function advance(page: Page, secs: number) {
  await page.evaluate((s) => window.__coopquorumMock!.advance(s), secs);
}

async function nav(page: Page, name: string) {
  await page.getByRole("navigation").getByRole("link", { name }).click();
}

test.beforeEach(async ({ page }) => {
  // Start every test disconnected.
  await page.addInitScript(() => window.localStorage.clear());
});

test("anyone can see the balance, the rules and where money went", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("balance")).toHaveText("3,450 XLM");
  await expect(page.getByText("4 members")).toBeVisible();
  await expect(page.getByText(/Proposals need 50% of members to vote/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Proposal 0" })).toBeVisible();

  await page.getByRole("link", { name: "See proposals" }).click();
  await expect(page.getByRole("tab", { name: "Voting (1)" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("link", { name: /Add GC7R…Y7IG as a member/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Admit Kano Seeds as a member" })).toBeVisible();
  await expect(page.getByText("Voted by SMS")).toBeVisible();
  await expect(page.getByText("Connect your wallet to do this.")).toBeVisible();
});

test("a visitor without a wallet tries to break the rules and is refused", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try to take it" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Try to take the money" })).toBeVisible();
  for (let n = 1; n <= 3; n++) {
    await page.getByRole("button", { name: "Try it", exact: true }).first().click();
    await expect(page.getByText("Refused", { exact: true })).toHaveCount(n);
  }
  await expect(page.getByTestId("purse")).toHaveText("3,450 XLM");
});

test("a member pays dues", async ({ page }) => {
  await page.goto("/");
  await connectAs(page, "Member 2");
  await expect(page.getByText("You have paid 1,200 XLM in dues.")).toBeVisible();
  await page.getByRole("textbox", { name: "Amount (XLM)" }).fill("50");
  await page.getByRole("button", { name: "Pay 50 XLM" }).click();
  await expect(page.getByText("Done. It is recorded on the treasury.")).toBeVisible();
  await expect(page.getByText("You have paid 1,250 XLM in dues.")).toBeVisible();
  await expect(page.getByTestId("balance")).toHaveText("3,500 XLM");
});

test("a member proposes a payment, members vote, and it is carried out", async ({ page }) => {
  await page.goto("/");
  await connectAs(page, "Member 1");
  await nav(page, "Proposals");
  await page.getByRole("link", { name: "New proposal" }).click();
  await page.getByRole("textbox", { name: "Recipient address (G…)" }).fill(
    "GC7RY4PN452R7CEJE5UIKLZD43IVRVR3CDCBST7XD36QXGTZKXKZY7IG",
  );
  await page.getByRole("textbox", { name: "Amount (XLM)" }).fill("200");
  await page.getByRole("textbox", { name: "Title" }).fill("Buy fertiliser");
  await page.getByRole("textbox", { name: /Description/ }).fill("Ten bags of NPK for the dry-season plots.");
  await page.getByRole("button", { name: "Review" }).click();
  await expect(page.getByTestId("review-effect")).toHaveText("If this passes, the treasury pays 200 XLM to GC7R…Y7IG.");
  await page.getByRole("button", { name: "Sign and submit" }).click();

  await expect(page).toHaveURL(/\/proposal\?id=3$/);
  await expect(page.getByRole("heading", { level: 1, name: "Buy fertiliser" })).toBeVisible();
  await page.getByRole("button", { name: "Vote yes" }).click();
  await expect(page.getByText("You have voted on this proposal.")).toBeVisible();

  // Two more members vote: 3 of 4, all yes.
  for (const member of ["Member 2", "Member 3"]) {
    await page.getByRole("button", { name: "Disconnect" }).click();
    await connectAs(page, member);
    await page.getByRole("button", { name: "Vote yes" }).click();
    await expect(page.getByText("You have voted on this proposal.")).toBeVisible();
  }
  await expect(page.getByText("With the votes so far, this proposal passes.")).toBeVisible();

  // Voting (2 days) and the delay (12 hours) pass.
  await advance(page, 60 * HOUR);
  await page.getByRole("link", { name: "All proposals" }).click();
  await page.getByRole("tab", { name: /Passed/ }).click();
  await page.getByRole("link", { name: /Pay 200 XLM to GC7R…Y7IG/ }).click();
  await page.getByRole("button", { name: "Pay 200 XLM to GC7R…Y7IG" }).click();
  await expect(page.getByText("Carried out", { exact: true }).first()).toBeVisible();

  await page.getByRole("link", { name: "CoopQuorum" }).click();
  await expect(page.getByTestId("balance")).toHaveText("3,250 XLM");
});

test("the proposer cancels a proposal; a non-member cannot vote or propose", async ({ page }) => {
  await page.goto("/proposal?id=2");
  await connectAs(page, "Not a member");
  await expect(page.getByText("This wallet is not a member of the co-op.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Vote yes" })).toHaveCount(0);

  await page.getByRole("button", { name: "Disconnect" }).click();
  await connectAs(page, "Member 1");
  await page.getByRole("button", { name: "Cancel this proposal" }).click();
  await expect(page.getByText("Cancel proposal 2? This cannot be undone.")).toBeVisible();
  await page.getByRole("button", { name: "Cancel this proposal" }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
});

test("the committee registers a member's phone for SMS voting", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByText("Connect your wallet to do this.")).toBeVisible();
  await connectAs(page, "Member 4");
  await page.getByLabel("Onboarding code").fill("wrong-code");
  await page.getByLabel("Phone number, with country code").fill("+234 803 123 4567");
  await page.getByRole("button", { name: "Check number" }).click();
  await expect(page.getByText("That onboarding code is wrong.")).toBeVisible();

  await page.getByLabel("Onboarding code").fill("mock-onboarding-code");
  await page.getByRole("button", { name: "Check number" }).click();
  await expect(page.getByText("Ask the member: does their number end in 4567?")).toBeVisible();
  await page.getByRole("button", { name: "Register phone ending 4567" }).click();
  await expect(page.getByText("Phone ending 4567 can now vote by SMS.")).toBeVisible();

  await nav(page, "Members");
  await expect(page.getByText("Phone registered")).toHaveCount(2);
});
