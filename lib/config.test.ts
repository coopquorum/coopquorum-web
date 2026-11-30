import { describe, expect, it } from "vitest";
import { ConfigError, readConfig } from "./config";

const base = {
  NEXT_PUBLIC_STELLAR_NETWORK: "testnet",
  NEXT_PUBLIC_STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
  NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE: "Test SDF Network ; September 2015",
};

describe("readConfig", () => {
  it("reads the required values and applies defaults", () => {
    expect(readConfig(base)).toEqual({
      network: "testnet",
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
      treasuryId: undefined,
      assetCode: "XLM",
      assetDecimals: 7,
      apiUrl: undefined,
    });
  });

  it("accepts a treasury id, asset and API URL", () => {
    const id = `C${"A".repeat(55)}`;
    const config = readConfig({
      ...base,
      NEXT_PUBLIC_TREASURY_ID: id,
      NEXT_PUBLIC_ASSET_CODE: "USDC",
      NEXT_PUBLIC_ASSET_DECIMALS: "7",
      NEXT_PUBLIC_API_URL: "http://localhost:8080",
    });
    expect(config.treasuryId).toBe(id);
    expect(config.assetCode).toBe("USDC");
    expect(config.apiUrl).toBe("http://localhost:8080");
  });

  it.each([
    [{ NEXT_PUBLIC_STELLAR_NETWORK: undefined }, /NETWORK is not set/],
    [{ NEXT_PUBLIC_STELLAR_NETWORK: "localnet" }, /must be one of/],
    [{ NEXT_PUBLIC_STELLAR_RPC_URL: "soroban-testnet" }, /http\(s\) URL/],
    [{ NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE: " " }, /PASSPHRASE is not set/],
    [{ NEXT_PUBLIC_TREASURY_ID: "GABC" }, /contract id/],
    [{ NEXT_PUBLIC_ASSET_DECIMALS: "-1" }, /whole number/],
    [{ NEXT_PUBLIC_ASSET_DECIMALS: "7.5" }, /whole number/],
  ])("rejects %j", (override, message) => {
    expect(() => readConfig({ ...base, ...override })).toThrow(ConfigError);
    expect(() => readConfig({ ...base, ...override })).toThrow(message);
  });
});
