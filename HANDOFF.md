# Handoff

The state of this repo for whoever works on it next, human or agent. Rewrite this file at the end of every working session; do not append a diary. Keep it under one screen.

Last updated: 2026-12-01

## Status

M2 is in three pull requests. Parts 1 (data layer, #3) and 2 (read screens, #4) are merged. Part 3 (wallet write flows) is built and tested on branch `m2-write-flows`; its pull request is the last step of M2.

## Done so far

- Data layer and read screens (parts 1 and 2), checked against the testnet treasury `CD7Q44I7…SRLU`.
- Part 3: `lib/wallet.tsx` (Wallets Kit, lazy-loaded; test accounts in the mock build), `lib/services.ts` (description store and phone hasher over HTTP to the SMS bot), `lib/use-tx.ts`, and the screens: pay dues on `/`, vote/cancel/execute on `/proposals/[id]`, `/proposals/new` with a review step, `/onboarding`.
- 130 unit tests; 5 Playwright flows (`e2e/`) on phone and desktop against the mock build, which builds into `.next-e2e`. CI runs them and a first-load JS budget check.
- Home keeps its size while loading (placeholders), which removed its layout shift.

## Next step

Open the part 3 pull request with Lighthouse numbers, merge it after green CI, then the SMS bot M3 (it must add CORS for `WEB_ORIGIN` and host `/descriptions`; until then the real build cannot store descriptions or hash phones, only the mock build can).

## Open questions

- None blocking. The description store host is decided (the SMS bot; see `docs/DECISIONS.md`).

## Things that will bite you

- `next build` needs the `NEXT_PUBLIC_*` variables: copy `.env.example` to `.env.local`.
- Next.js inlines `process.env.NEXT_PUBLIC_X` only when written in full; keep the explicit list in `lib/config.ts`.
- TypeScript is pinned to 6.0 and ESLint to 9 on purpose (see `docs/DECISIONS.md`).
- Tests that touch the Stellar SDK need `// @vitest-environment node`: its `Uint8Array` checks fail across jsdom's realm.
- `react-hooks` lint forbids synchronous `setState` in effects and non-literal dependency arrays; `lib/use-async.ts` keys each load by its inputs instead.
- RPC `getEvents` scans 10,000 ledgers per request; history paging is in `lib/stellar.ts`.
- `package.json` overrides `zod` to 4.6.7 to clear high-severity advisories in the wallet kit's unused WalletConnect chain (`docs/DECISIONS.md`). Recheck if WalletConnect is ever enabled.
- Mock state lives in the page: an e2e test must stay in one page load and move by links, not `page.goto`. `window.__coopquorumMock.advance(secs)` moves the mock clock.
- Lighthouse on a slow machine (CPU benchmark under 1000) inflates blocking time two to three times; compare runs on the same machine only.

## Do not change without asking

- The repo and organization names.
- Commit identity: EthTobi only (`294755310+EthTobi@users.noreply.github.com`).
