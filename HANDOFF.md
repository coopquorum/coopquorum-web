# Handoff

The state of this repo for whoever works on it next, human or agent. Rewrite this file at the end of every working session; do not append a diary. Keep it under one screen.

Last updated: 2026-12-04

## Status

Owner account: EthTobi (`294755310+EthTobi@users.noreply.github.com`). Every commit uses this identity, with no AI co-author lines, and merges are done locally (`docs/standards/11-wave-launch.md`, Part A).

M0 to M4 are merged across the CoopQuorum repos: the roadmap in `docs/PROJECT_PLAN.md` is complete on testnet. This repo has 15 open Wave issues (#6 to #13 and #15 to #21), each labelled `wave` and a complexity (trivial 100, medium 150, high 200); about 40% are 100-point issues for newcomers.

## Done in the last session

- Issues: SMS votes cast in a member's name (#6), rule changes shown as old and new values (#7), server-rendered public data for the Lighthouse budget (#8), Lighthouse CI (#9), axe checks in e2e (#10), CSV export (#11), French and locale loading (#12), paging the proposals list (#13).
- README links the threat model.

## In progress

- Nothing uncommitted.

## Next step

Next: launch. Run Part B of `docs/standards/11-wave-launch.md` across the three CoopQuorum repos, in order, without waiting to be asked. Known gaps on 2026-12-04:

1. **B1 fails.** The history has `Co-Authored-By` lines for an AI tool (contracts 27 commits, sms-bot 49, web 27), so GitHub lists it as a contributor. Back up, prepare the rewrite to EthTobi only, and have the owner run the force-push script.
2. **B4.** `coopquorum-web` is not live yet: deploy it to Vercel after the owner runs `npx vercel login`, and add the link to the README.
3. **B5 to B8.** Check the live site, then run the drips-wave-readiness skill on every repo until each is READY.
4. **B11 and B12.** Write `wave-orgs/coopquorum/drips-application-answers.txt`; the owner (EthTobi) then applies.

The SMS bot does not have to be hosted to apply (sms-bot #19 covers hosting).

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
