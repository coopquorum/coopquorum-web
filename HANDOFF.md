# Handoff

The state of this repo for whoever works on it next, human or agent. Rewrite this file at the end of every working session; do not append a diary. Keep it under one screen.

Last updated: 2026-12-04

## Status

M0 to M4 are merged across the CoopQuorum repos: the roadmap in `docs/PROJECT_PLAN.md` is complete on testnet. This repo has 15 open Wave issues (#6 to #13 and #15 to #21), each labelled `wave` and a complexity (trivial 100, medium 150, high 200); about 40% are 100-point issues for newcomers.

## Done in the last session

- Issues: SMS votes cast in a member's name (#6), rule changes shown as old and new values (#7), server-rendered public data for the Lighthouse budget (#8), Lighthouse CI (#9), axe checks in e2e (#10), CSV export (#11), French and locale loading (#12), paging the proposals list (#13).
- README links the threat model.

## In progress

- Nothing uncommitted.

## Next step

The organization owner applies to Drips Wave (`docs/standards/05-waves-and-issues.md`, "Before applying"). Then deploy the web app to Vercel on testnet (needs `vercel login` with the CoopQuorum account) and host the SMS bot with Postgres (see sms-bot #19, the deploy guide). During a Wave: assign issues, review within 24 hours, merge on green CI.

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
