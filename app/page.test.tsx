import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

describe("Home", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_STELLAR_NETWORK", "testnet");
    vi.stubEnv("NEXT_PUBLIC_STELLAR_RPC_URL", "https://soroban-testnet.stellar.org");
    vi.stubEnv("NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE", "Test SDF Network ; September 2015");
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("explains the treasury and shows the network", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("The co-op treasury, in the open");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("Network: testnet")).toBeTruthy();
  });
});
