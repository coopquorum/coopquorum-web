# coopquorum-web

Part of **CoopQuorum**. Web front end (Next.js, TypeScript).

**Try it:** https://coopquorum.github.io/coopquorum-web/ (Stellar testnet, demo treasury). Proposal descriptions and SMS sign-up need the SMS bot's API, which is not hosted yet; everything else reads and writes the live contract. No wallet? [Try to take the money](https://coopquorum.github.io/coopquorum-web/try/) and watch the contract refuse.

CoopQuorum is a shared treasury for farmer and worker co-operatives. Members pay dues into it and propose spending (seeds, equipment, transport). They vote one member, one vote, and the treasury pays out only when a proposal passes quorum. This app is where members with a smartphone see the balance, read proposals, vote, and where the committee registers members' phones for SMS voting.

## Status

- **M0 (bootstrap):** done. App skeleton, design direction and tokens, the full screen spec, formatting and error-message modules with tests, and CI.
- **M2 (web):** done. The full proposal lifecycle in the browser: read screens, wallet connection, pay dues, create, vote, cancel and carry out proposals, and the SMS onboarding helper. Unit tests, plus Playwright end-to-end tests on a mock treasury.
- **M4 (Wave-ready):** done. Open Wave issues with complexity labels; the threat model is in coopquorum-contracts.

Unaudited. Testnet only.

## Testnet

| What | Value |
| --- | --- |
| Treasury contract | [`CD7Q44I7BD4OEF3VL5HI23CD4V54VBESI6Y5FZZ6DRU7QGJ4IPGVSRLU`](https://stellar.expert/explorer/testnet/contract/CD7Q44I7BD4OEF3VL5HI23CD4V54VBESI6Y5FZZ6DRU7QGJ4IPGVSRLU) |
| Network | Stellar testnet, RPC `https://soroban-testnet.stellar.org` |
| SMS relay (`config.relay`) | `GC7RY4PN452R7CEJE5UIKLZD43IVRVR3CDCBST7XD36QXGTZKXKZY7IG` |
| Deploy record | [coopquorum-contracts deployment table](https://github.com/coopquorum/coopquorum-contracts#deployment-testnet) (transaction, ledger, deployer) |

## Architecture

```mermaid
flowchart LR
  user([Member browser + wallet]) --> web[coopquorum-web]
  web -- "Stellar RPC" --> treasury[(treasury contract)]
  web -- "descriptions by sha256" --> store[(description store)]
```

| Path | What it is |
| --- | --- |
| `app/` | Pages (App Router) and the design tokens in `app/globals.css` |
| `components/` | The screens: overview, proposals, proposal detail with vote/cancel/execute, new proposal, members, SMS onboarding |
| `lib/stellar.ts` | The only module that talks to Stellar RPC |
| `lib/wallet.tsx` | Wallet connection through Stellar Wallets Kit |
| `e2e/` | Playwright tests of each main flow, on the mock build |
| `lib/format.ts` | Money as `bigint`, amount parsing, addresses, durations, basis points |
| `lib/config.ts` | Reads and validates the `NEXT_PUBLIC_*` settings |
| `lib/contract-errors.ts` | Contract error codes to plain-language messages |
| `messages/en.json` | Every string users see. Translations are welcome. |

## Quick start

You need Node.js 22.12 or newer.

```bash
git clone https://github.com/coopquorum/coopquorum-web.git
cd coopquorum-web
npm ci
cp .env.example .env.local
npm run dev          # http://localhost:3000
```

To click through every flow without a wallet or network, run the mock build: an in-memory treasury with the contract's rules, test accounts in the "Connect wallet" menu, and the onboarding code `mock-onboarding-code`.

```bash
NEXT_PUBLIC_TREASURY_MOCK=1 npm run dev
```

The checks CI runs:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run budget       # with the build running: first-load JS per route under 200 KB gzip
npx playwright install chromium   # once
npm run e2e          # builds the mock app into .next-e2e and runs the flows
```

## Documents

| Document | What it holds |
| --- | --- |
| [`docs/SCREENS.md`](docs/SCREENS.md) | Routes, screens, error messages, formatting rules. This is the spec. |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design direction, palette, type, tokens |
| [`docs/PRD.md`](docs/PRD.md) | What the product must do and for whom |
| [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) | Every repo, milestones, starter issues |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How this repo fits into CoopQuorum |
| [Threat model](https://github.com/coopquorum/coopquorum-contracts/blob/main/docs/THREAT_MODEL.md) | What can go wrong with the money and the votes, and what limits it (one model for all CoopQuorum repos, kept in coopquorum-contracts) |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Dated decisions |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | How to pick an issue and open a pull request |
| [`AGENTS.md`](AGENTS.md) | Rules for anyone, human or agent, changing this repo |

## Other CoopQuorum repos

- [`coopquorum-contracts`](https://github.com/coopquorum/coopquorum-contracts): Soroban smart contracts (Rust)
- [`coopquorum-sms-bot`](https://github.com/coopquorum/coopquorum-sms-bot): SMS voting relay (Fastify, PostgreSQL)

## Licence

[Apache-2.0](LICENSE)
