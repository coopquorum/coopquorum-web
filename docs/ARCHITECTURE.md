# Architecture: coopquorum-web

How this repo fits into CoopQuorum and how it is built inside. Update it in the same pull request as any change that adds a component, a dependency between repos, or a trust boundary.

## The project as a whole

```mermaid
flowchart LR
  subgraph Stellar testnet
    treasury[(coopquorum-contracts: treasury)]
  end
  user([Member browser + wallet]) --> web[coopquorum-web]
  web -- "Stellar RPC: read, simulate, submit" --> treasury
  bot[coopquorum-sms-bot] -- vote_by_relay --> treasury
  web -- "PUT/GET descriptions by sha256" --> store[(description store)]
```

| Repo | What it is |
| --- | --- |
| [`coopquorum-contracts`](https://github.com/coopquorum/coopquorum-contracts) | Soroban smart contracts (Rust) |
| [`coopquorum-web`](https://github.com/coopquorum/coopquorum-web) | Web front end (Next.js, TypeScript) |
| [`coopquorum-sms-bot`](https://github.com/coopquorum/coopquorum-sms-bot) | TypeScript service (Fastify, PostgreSQL) |

This repo: **coopquorum-web** (Web front end (Next.js, TypeScript)).

## Inside this repo

Filled in at M0 from `docs/SCREENS.md`: one row per module or contract, with its path and responsibility.

| Component | Path | Responsibility |
| --- | --- | --- |
| Pages | `app/` | One route per screen in `docs/SCREENS.md`. Server components that render a `TreasuryGate` around client screens |
| Screens | `components/` | `Overview`, `ProposalList`, `ProposalDetail`, `MemberList` and the shared `Money`, `Address`, `StatusTag`, `TurnoutBar` and `LoadState` |
| Treasury context | `lib/treasury-context.tsx` | Picks the RPC `TreasuryApi`, or the in-memory mock (`lib/mock-treasury.ts`) when `NEXT_PUBLIC_TREASURY_MOCK=1` |
| Text | `lib/present.ts` | Plain-language sentences for kinds, rules, statuses, deadlines and errors |
| Design tokens | `app/globals.css` | The palette, type scale and radii from `docs/DESIGN.md`, as CSS variables and Tailwind theme values |
| Configuration | `lib/config.ts` | Reads and validates the `NEXT_PUBLIC_*` settings |
| Formatting | `lib/format.ts` | Money as `bigint`, parsing typed amounts, addresses, durations, basis points |
| Contract errors | `lib/contract-errors.ts` | Contract error code to plain-language message |
| Messages | `messages/en.json` | Every user-facing string |
| Network | `lib/stellar.ts` | The only module that talks to Stellar RPC. Exposes `TreasuryApi` (views, writes and event history), so screens and e2e tests can use a mock |
| Treasury types | `lib/treasury.ts` | The contract's types and strict decoders from `scValToNative` values; the pass rule and expiry, as in `SPEC.md` |
| Descriptions | `lib/descriptions.ts` | Canonical JSON, sha256, and the description store client that refuses text whose hash differs |

## Data flow

Voting on a proposal (M2):

1. The proposal page reads `proposal(id)`, `status(id)` and `has_voted` through `lib/stellar.ts`.
2. It fetches the description from the store and checks its sha256 against `description_hash`.
3. The member taps "Vote yes". `lib/stellar.ts` simulates `vote`, asks the wallet (through Stellar Wallets Kit) to sign, and submits.
4. On failure, `lib/contract-errors.ts` turns the contract error code into a message from `messages/en.json`.

## Trust boundaries

| Boundary | What crosses it | How it is checked |
| --- | --- | --- |
| User wallet to contract | signed invocation | `require_auth` on the acting address |
| Browser to description store | description JSON | The app re-hashes what it gets back and refuses to show text whose sha256 differs from the on-chain `description_hash` |
| Browser bundle | `NEXT_PUBLIC_*` values | Public by design; no secret is ever put in them |

## State

| Where | What is stored | Who can change it |
| --- | --- | --- |
| Treasury contract | all treasury state | members, through signed transactions |
| Description store | proposal title and body, keyed by sha256 | anyone can add; content can't be changed without changing its hash |
| Browser | nothing beyond the wallet kit's choice of wallet | the user |

## External dependencies

| Dependency | Used for | What happens if it is down |
| --- | --- | --- |
| Stellar RPC (testnet) | reads, simulation, submission | Screens show "Can't reach the network" with a retry; nothing is cached as if it were fresh |
| Description store | proposal text | The proposal shows its kind, amounts and tally without the text, plus a notice |
| Google Fonts (build time only) | `next/font` downloads the two typefaces when the app is built | The build fails; at runtime the fonts are self-hosted, so there is no request |

## Deployment

Testnet only until the mainnet milestone. Contract ids are recorded in `deployments/testnet.json` in the contracts repo.
