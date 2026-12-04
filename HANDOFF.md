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

Launch (Part B of `docs/standards/11-wave-launch.md`), in progress on 2026-12-04:

- **B1 identity: rewritten locally, waiting for the owner.** History rewritten with `git filter-repo` (every commit EthTobi <294755310+EthTobi@users.noreply.github.com>, no Co-Authored-By or Generated-with lines; file contents identical to before). Backups: `../history-backup-2026-12-04/*.bundle`. The owner runs `../push-rewritten-history.ps1` (force-with-lease against the old `main`). Afterwards check the contributors page shows only EthTobi. Pull request descriptions were cleaned of attribution lines (done).
- **B2 branches:** pass (only `main` on GitHub).
- **B3 testnet:** pass. Treasury `CD7Q44I7…SRLU` answers read calls; README has the deployment table.
- **B4 Vercel:** waiting for the owner to run `npx vercel login`.
- **B5 live check:** after B4.
- **B6 threat model:** pass (linked from README and SECURITY.md in all three repos).
- **B7 metadata:** pass except the GitHub homepage, which is set to the live site after B4. Descriptions, topics, manifest links and `.gitignore` done.
- **B8 readiness:** READY, every check passing (score 100%), one warning: homepage pending B4.
- **B9 issues:** 15 open (05 asks for 15+; 11 says 8 to 12; kept at 15).
- **B11 answers:** `../drips-application-answers.txt`, live-site line pending B4.
- **B12:** after B4 and B5.

The local commits on `main` since the rewrite (README, SECURITY, metadata, this file) go up with the force push; do not push before it.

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
