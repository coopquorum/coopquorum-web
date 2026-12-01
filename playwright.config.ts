import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against the mock build (NEXT_PUBLIC_TREASURY_MOCK=1):
// an in-memory treasury that applies the contract's rules, test wallet
// accounts, and in-memory description and phone services. Mock state lives in
// the page, so each test stays within one page load and navigates by links.
const PORT = 3210;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: {
      NEXT_DIST_DIR: ".next-e2e",
      NEXT_PUBLIC_TREASURY_MOCK: "1",
      NEXT_PUBLIC_STELLAR_NETWORK: "testnet",
      NEXT_PUBLIC_STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
      NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE: "Test SDF Network ; September 2015",
      NEXT_PUBLIC_TREASURY_ID: "CD7Q44I7BD4OEF3VL5HI23CD4V54VBESI6Y5FZZ6DRU7QGJ4IPGVSRLU",
      NEXT_PUBLIC_ASSET_CODE: "XLM",
      NEXT_PUBLIC_ASSET_DECIMALS: "7",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
