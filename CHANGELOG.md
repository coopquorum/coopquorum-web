# Changelog

All notable changes to this repo are recorded here. The format follows Keep a Changelog.

## [Unreleased]

### Added

- M0: Next.js 16 app with strict TypeScript, Tailwind CSS 4 design tokens from `docs/DESIGN.md`, ESLint, Vitest, and CI (lint, typecheck, test, build, npm audit, gitleaks).
- `docs/SCREENS.md` completed: routes, screens, description store, error messages, formatting rules.
- `lib/format.ts` (bigint money, amount parsing, addresses, durations, basis points), `lib/config.ts`, `lib/contract-errors.ts`, `messages/en.json`.
- Home page that explains the treasury.
- M2: read screens: treasury overview (balance, members, rules, open proposals, recent payments), proposals list with tabs, turnout bars and countdowns, proposal detail with verified description, tally and SMS vote marks, and members with dues and SMS status. In-memory mock treasury for tests (`NEXT_PUBLIC_TREASURY_MOCK=1`).
- M2: `lib/stellar.ts` (`TreasuryApi`: views, writes through the member's wallet, event history with cursor paging), `lib/treasury.ts` (strict decoders, pass rule, expiry) and `lib/descriptions.ts` (canonical JSON, sha256, a store client that refuses mismatched text), checked against the testnet treasury.
