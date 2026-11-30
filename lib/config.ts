// Reads and checks the public configuration listed in docs/SCREENS.md. Network
// details always come from here, never from literals in screens or logic.

export type Network = "testnet" | "futurenet" | "mainnet";

export interface AppConfig {
  network: Network;
  rpcUrl: string;
  networkPassphrase: string;
  treasuryId: string | undefined;
  assetCode: string;
  assetDecimals: number;
  apiUrl: string | undefined;
}

export class ConfigError extends Error {}

const NETWORKS: readonly Network[] = ["testnet", "futurenet", "mainnet"];

type Env = Record<string, string | undefined>;

function required(env: Env, key: string): string {
  const value = env[key]?.trim();
  if (!value) throw new ConfigError(`${key} is not set. Copy .env.example to .env.local.`);
  return value;
}

export function readConfig(env: Env): AppConfig {
  const network = required(env, "NEXT_PUBLIC_STELLAR_NETWORK") as Network;
  if (!NETWORKS.includes(network)) {
    throw new ConfigError(`NEXT_PUBLIC_STELLAR_NETWORK must be one of ${NETWORKS.join(", ")}.`);
  }
  const rpcUrl = required(env, "NEXT_PUBLIC_STELLAR_RPC_URL");
  if (!/^https?:\/\//.test(rpcUrl)) {
    throw new ConfigError("NEXT_PUBLIC_STELLAR_RPC_URL must be an http(s) URL.");
  }
  const treasuryId = env.NEXT_PUBLIC_TREASURY_ID?.trim() || undefined;
  if (treasuryId && !/^C[A-Z2-7]{55}$/.test(treasuryId)) {
    throw new ConfigError("NEXT_PUBLIC_TREASURY_ID must be a contract id starting with C.");
  }
  const decimalsText = env.NEXT_PUBLIC_ASSET_DECIMALS?.trim() || "7";
  const assetDecimals = Number(decimalsText);
  if (!Number.isInteger(assetDecimals) || assetDecimals < 0 || assetDecimals > 18) {
    throw new ConfigError("NEXT_PUBLIC_ASSET_DECIMALS must be a whole number from 0 to 18.");
  }
  return {
    network,
    rpcUrl,
    networkPassphrase: required(env, "NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE"),
    treasuryId,
    assetCode: env.NEXT_PUBLIC_ASSET_CODE?.trim() || "XLM",
    assetDecimals,
    apiUrl: env.NEXT_PUBLIC_API_URL?.trim() || undefined,
  };
}

/**
 * The app's configuration. Next.js inlines `process.env.NEXT_PUBLIC_*` only
 * when each key is written out in full, so they are listed one by one.
 */
export function appConfig(): AppConfig {
  return readConfig({
    NEXT_PUBLIC_STELLAR_NETWORK: process.env.NEXT_PUBLIC_STELLAR_NETWORK,
    NEXT_PUBLIC_STELLAR_RPC_URL: process.env.NEXT_PUBLIC_STELLAR_RPC_URL,
    NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE: process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
    NEXT_PUBLIC_TREASURY_ID: process.env.NEXT_PUBLIC_TREASURY_ID,
    NEXT_PUBLIC_ASSET_CODE: process.env.NEXT_PUBLIC_ASSET_CODE,
    NEXT_PUBLIC_ASSET_DECIMALS: process.env.NEXT_PUBLIC_ASSET_DECIMALS,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  });
}
