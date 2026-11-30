# Handoff

The state of this repo for whoever works on it next, human or agent. Rewrite this file at the end of every working session; do not append a diary. Keep it under one screen.

Last updated: 2026-11-30

## Status

M2 is in three pull requests. Parts 1 (data layer, #3) and 2 (read screens, #4) are merged. Part 3 (wallet write flows) is in progress on branch `m2-write-flows`.

## Done so far

- `lib/stellar.ts` (`TreasuryApi`), `lib/treasury.ts` (decoders), `lib/descriptions.ts` (hash-checked store client), all checked against the testnet treasury `CD7Q44I7…SRLU`.
- Screens: `/`, `/proposals`, `/proposals/[id]`, `/members`. In-memory mock treasury with `NEXT_PUBLIC_TREASURY_MOCK=1`.
- 102 unit tests.

## In progress (part 3)

- `@creit.tech/stellar-wallets-kit` 2.8.0 and `@playwright/test` 1.65.1 are installed and pinned; nothing uses them yet.
- To build: `lib/wallet.ts` (Wallets Kit; a mock wallet that picks a mock member in mock mode), connect button in the header, "Pay dues" card on `/`, `/proposals/new` (kind picker, description, review step), vote/cancel/execute on `/proposals/[id]`, `/onboarding` (onboarding code in memory only, calls the bot's `/v1/phone-hash`).
- Playwright e2e per main flow against the mock build; mock needs a test hook to advance time for execute. Lighthouse numbers and screenshots in the PR.

## Next step

Finish part 3, then the SMS bot M3 (it must add CORS for `WEB_ORIGIN` and host `/descriptions`).

## Open questions

- None blocking. The description store host is decided (the SMS bot; see `docs/DECISIONS.md`).

## Things that will bite you

- `next build` needs the `NEXT_PUBLIC_*` variables: copy `.env.example` to `.env.local`.
- Next.js inlines `process.env.NEXT_PUBLIC_X` only when written in full; keep the explicit list in `lib/config.ts`.
- TypeScript is pinned to 6.0 and ESLint to 9 on purpose (see `docs/DECISIONS.md`).
- Tests that touch the Stellar SDK need `// @vitest-environment node`: its `Uint8Array` checks fail across jsdom's realm.
- `react-hooks` lint forbids synchronous `setState` in effects and non-literal dependency arrays; `lib/use-async.ts` keys each load by its inputs instead.
- RPC `getEvents` scans 10,000 ledgers per request; history paging is in `lib/stellar.ts`.

## Do not change without asking

- The repo and organization names.
- Commit identity: EthTobi only (`294755310+EthTobi@users.noreply.github.com`).
