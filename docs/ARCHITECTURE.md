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
| Screens | `components/` | `Overview`, `ProposalList`, `ProposalDetail`, `MemberList`, and the write screens `DuesCard`, `ProposalActions` (vote, cancel, execute), `CreateProposal` and `Onboarding`; shared `Money`, `Address`, `StatusTag`, `TurnoutBar`, `LoadState`, `TxStatus` and `WalletButton` |
| Treasury context | `lib/treasury-context.tsx` | Builds the `Services` (`TreasuryApi`, description store, phone hasher): the real ones, or in-memory ones (`lib/mock-treasury.ts`, `lib/mock-services.ts`) when `NEXT_PUBLIC_TREASURY_MOCK=1` |
| Wallet | `lib/wallet.tsx` | Stellar Wallets Kit, loaded only on "Connect wallet"; exposes the address and a `Signer`. The mock build offers test accounts instead |
| Off-chain services | `lib/services.ts` | `DescriptionStore` and `PhoneHasher` interfaces with HTTP clients for the SMS bot (`/descriptions`, `/v1/phone-hash`) |
| Writes | `lib/use-tx.ts` | Runs one signed write: waiting for the wallet, submitting, done or a plain-language error |
| End-to-end tests | `e2e/`, `playwright.config.ts` | One test per main flow on the mock build, on a phone and a desktop viewport |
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
4. On failure, `lib/contract-errors.ts` turns the contract error code into a message from `messages/en.json`. A wallet that refuses to sign is reported apart ("Nothing was sent").

Creating a proposal:

1. The member fills the form; the app checks addresses, amounts and percentages, then shows a review of exactly what will happen.
2. On "Sign and submit" the app stores `{title, body}` in the description store and gets back its sha256.
3. It calls `propose(proposer, kind, description_hash)`, and opens the new proposal's page.

Registering a phone (onboarding day):

1. A committee member types the onboarding code and the member's number. The app sends them to the SMS bot's `/v1/phone-hash` and gets back the hash and the last four digits. Neither the code nor the number is stored anywhere.
2. The committee member confirms the last four digits with the member, then the member signs `register_phone` with their wallet.

## Trust boundaries

| Boundary | What crosses it | How it is checked |
| --- | --- | --- |
| User wallet to contract | signed invocation | `require_auth` on the acting address |
| Browser to description store | description JSON | The app re-hashes what it gets back and refuses to show text whose sha256 differs from the on-chain `description_hash` |
| Browser to SMS bot phone hashing | phone number, onboarding code | HTTPS; the bot checks the code and rate-limits. The app keeps both only in component memory |
| Browser to wallet extension | unsigned transaction XDR | The wallet shows the call to the member, who approves or refuses it |
| Browser bundle | `NEXT_PUBLIC_*` values | Public by design; no secret is ever put in them |

## State

| Where | What is stored | Who can change it |
| --- | --- | --- |
| Treasury contract | all treasury state | members, through signed transactions |
| Description store | proposal title and body, keyed by sha256 | anyone can add; content can't be changed without changing its hash |
| Browser | `localStorage["coopquorum.wallet"]`: the chosen wallet id and public address, nothing else | the user (Disconnect clears it) |

## External dependencies

| Dependency | Used for | What happens if it is down |
| --- | --- | --- |
| Stellar RPC (testnet) | reads, simulation, submission | Screens show "Can't reach the network" with a retry; nothing is cached as if it were fresh |
| Description store | proposal text | The proposal shows its kind, amounts and tally without the text, plus a notice. Creating a proposal stops before signing ("couldn't save the description") |
| SMS bot phone hashing | onboarding | The onboarding screen says the service is unavailable; nothing else is affected |
| Wallet extension | signing | Writes can't be made; every read screen still works |
| Google Fonts (build time only) | `next/font` downloads the two typefaces when the app is built | The build fails; at runtime the fonts are self-hosted, so there is no request |

## Deployment

Testnet only until the mainnet milestone. Contract ids are recorded in `deployments/testnet.json` in the contracts repo.
