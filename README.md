# coopquorum-web

Part of **CoopQuorum**. Web front end (Next.js, TypeScript).

CoopQuorum is a shared treasury for farmer and worker co-operatives. Members pay dues into it and propose spending (seeds, equipment, transport). They vote one member, one vote, and the treasury pays out only when a proposal passes quorum. This app is where members with a smartphone see the balance, read proposals, vote, and where the committee registers members' phones for SMS voting.

## Status

- **M0 (bootstrap):** done. App skeleton, design direction and tokens, the full screen spec, formatting and error-message modules with tests, and CI.
- **M2 (web):** next. The full proposal lifecycle in the browser.

Unaudited. Testnet only.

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

The checks CI runs:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Documents

| Document | What it holds |
| --- | --- |
| [`docs/SCREENS.md`](docs/SCREENS.md) | Routes, screens, error messages, formatting rules. This is the spec. |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design direction, palette, type, tokens |
| [`docs/PRD.md`](docs/PRD.md) | What the product must do and for whom |
| [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) | Every repo, milestones, starter issues |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How this repo fits into CoopQuorum |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Dated decisions |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | How to pick an issue and open a pull request |
| [`AGENTS.md`](AGENTS.md) | Rules for anyone, human or agent, changing this repo |

## Other CoopQuorum repos

- [`coopquorum-contracts`](https://github.com/coopquorum/coopquorum-contracts): Soroban smart contracts (Rust)
- [`coopquorum-sms-bot`](https://github.com/coopquorum/coopquorum-sms-bot): SMS voting relay (Fastify, PostgreSQL)

## Licence

[Apache-2.0](LICENSE)
