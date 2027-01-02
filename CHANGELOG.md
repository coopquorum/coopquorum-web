# Changelog

All notable changes to this repo are recorded here. The format follows Keep a Changelog.

## [Unreleased]

### Added

- M0: Next.js 16 app with strict TypeScript, Tailwind CSS 4 design tokens from `docs/DESIGN.md`, ESLint, Vitest, and CI (lint, typecheck, test, build, npm audit, gitleaks).
- `docs/SCREENS.md` completed: routes, screens, description store, error messages, formatting rules.
- `lib/format.ts` (bigint money, amount parsing, addresses, durations, basis points), `lib/config.ts`, `lib/contract-errors.ts`, `messages/en.json`.
- Home page that explains the treasury.
- M2: read screens: treasury overview (balance, members, rules, open proposals, recent payments), proposals list with tabs, turnout bars and countdowns, proposal detail with verified description, tally and SMS vote marks, and members with dues and SMS status. In-memory mock treasury for tests (`NEXT_PUBLIC_TREASURY_MOCK=1`).
- M2: write flows: wallet connection through Stellar Wallets Kit (Freighter, xBull, Albedo, LOBSTR, Rabet, Hana), pay dues, create a proposal with a review step, vote, cancel with a confirm step, carry out a passed proposal, and the SMS onboarding helper. Wallet refusals, network failures and contract errors each get their own plain message.
- M2: Playwright end-to-end tests of each main flow on the mock build, on phone and desktop; a first-load JavaScript budget check in CI.
- M2: `lib/stellar.ts` (`TreasuryApi`: views, writes through the member's wallet, event history with cursor paging), `lib/treasury.ts` (strict decoders, pass rule, expiry) and `lib/descriptions.ts` (canonical JSON, sha256, a store client that refuses mismatched text), checked against the testnet treasury.
- M4: eight Wave issues (#6 to #13) with complexity labels; the README links the project threat model.
- Live site on GitHub Pages (https://coopquorum.github.io/coopquorum-web/), deployed by `.github/workflows/pages.yml`.
- `/try`, "Try to take the money": a visitor with no wallet asks the live contract to pay a rejected proposal, repeat a finished one, or take a stranger's vote, and sees it refuse. Each try is a simulation; nothing is signed or sent. Linked from the home page.

### Changed

- The proposal page moved from `/proposals/<id>` to `/proposal?id=<id>` so the app exports as static files.

### Security

- Raised `ws` to 8.23.4 and 7.5.16 for four high-severity advisories (GHSA-25qv-j4h4-x525 and three more).
- Pinned `axios` 1.23.0 (GHSA-6746-99mh-37fc, high) and `es-toolkit` 1.53.1 (GHSA-mc5p-3gj7-h877, high).
- Pinned `ws` 8.23.1 inside `viem` for GHSA-37g9-w4hg-h9qr (high), reached only through the unused WalletConnect chain.
