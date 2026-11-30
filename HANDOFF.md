# Handoff

The state of this repo for whoever works on it next, human or agent. Rewrite this file at the end of every working session; do not append a diary. Keep it under one screen.

Last updated: 2026-11-30

## Status

Current milestone: M0 done on branch `m0-bootstrap` (pull request to `main`).
Local checks pass: lint, typecheck, 29 tests, production build, `npm audit` (0 high).

## Done in the last session

- `docs/SCREENS.md` completed (routes, screens, description store, all 24 error messages, formatting rules).
- `docs/DESIGN.md`: palette with computed contrast, typefaces, type scale, tokens.
- Next.js 16 skeleton, tokens in `app/globals.css`, `lib/format.ts`, `lib/config.ts`, `lib/contract-errors.ts`, `messages/en.json`, home page.
- CI: lint, typecheck, test, build, npm audit, gitleaks. Actions pinned to SHAs.

## In progress

- Nothing.

## Next step

M2: add `@stellar/stellar-sdk` and Stellar Wallets Kit in `lib/stellar.ts`, generate the treasury bindings from the deployed contract, then build the screens in `docs/SCREENS.md` in this order: proposal detail (vote), proposals list, create proposal, overview, members, onboarding. M2 also adds Playwright e2e tests and Lighthouse CI.

## Open questions

- Who hosts the description store (decide at M2; see `docs/DECISIONS.md`).
- The phone-hash derivation: `coopquorum-sms-bot/docs/API.md` defines it, and `/onboarding` must match it exactly.

## Things that will bite you

- `next build` needs the `NEXT_PUBLIC_*` variables: copy `.env.example` to `.env.local`.
- Next.js inlines `process.env.NEXT_PUBLIC_X` only when written in full; keep the explicit list in `lib/config.ts`.
- TypeScript is pinned to 6.0 and ESLint to 9 on purpose (see `docs/DECISIONS.md`).

## Do not change without asking

- The repo and organization names.
- Commit identity: EthTobi only (`294755310+EthTobi@users.noreply.github.com`).
