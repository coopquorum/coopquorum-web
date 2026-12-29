// Page addresses built in more than one place. The proposal page takes its id
// from the query string so the site can be exported as static files (GitHub
// Pages has no server to render /proposals/<id> for every id).

import type { Network } from "./config";

export function proposalHref(id: bigint | number | string): string {
  return `/proposal?id=${id}`;
}

/** The contract's page on stellar.expert, which covers testnet and mainnet only. */
export function explorerHref(network: Network, contractId: string): string | undefined {
  if (network === "futurenet") return undefined;
  return `https://stellar.expert/explorer/${network === "mainnet" ? "public" : network}/contract/${contractId}`;
}

const U64_MAX = (1n << 64n) - 1n;

/** The proposal id in `?id=`, or undefined when it is missing or not a u64. */
export function parseProposalId(raw: string | null): bigint | undefined {
  if (raw === null || !/^\d{1,20}$/.test(raw)) return undefined;
  const id = BigInt(raw);
  return id > U64_MAX ? undefined : id;
}
