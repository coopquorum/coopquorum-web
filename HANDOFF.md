# Handoff

The state of this repo for whoever works on it next, human or agent. Rewrite this file at the end of every working session; do not append a diary. Keep it under one screen.

Last updated: 2026-12-29

## Status

Owner account: EthTobi (`294755310+EthTobi@users.noreply.github.com`). Every commit uses this identity, with no AI co-author lines, and merges are done locally (`docs/standards/11-wave-launch.md`, Part A).

M0 to M4 are merged across the CoopQuorum repos: the roadmap in `docs/PROJECT_PLAN.md` is complete on testnet. This repo has 15 open Wave issues (#6 to #13 and #15 to #21), each labelled `wave` and a complexity (trivial 100, medium 150, high 200); about 40% are 100-point issues for newcomers.

## Done in the last session

- 2026-12-29 `/try` page (branch `feat/try-the-rules`): visitors without a wallet test the contract's rules by simulation. Checked against the live testnet treasury: `NotPassed`, `AlreadyExecuted` and `NotMember`.
- 2026-12-07 design audit with the Impeccable, Unslop, Taste, Hallmark and Vercel Web Interface Guidelines skills (installed in `~/.claude/skills`). Kept the ledger-book look (refinement, not redesign). Fixed: skip link, palette focus ring and selection, `color-scheme` for dark mode, balanced headings and paragraphs, two-row phone header. The detector's only remaining note, the cream background, is the deliberate palette in `docs/DESIGN.md`.
- Issues: SMS votes cast in a member's name (#6), rule changes shown as old and new values (#7), server-rendered public data for the Lighthouse budget (#8), Lighthouse CI (#9), axe checks in e2e (#10), CSV export (#11), French and locale loading (#12), paging the proposals list (#13).
- README links the threat model.

## In progress

- Nothing uncommitted.

## Next step

Repo upkeep, spread out so the history grows steadily: security checks (Dependabot, dependency review, ClamAV scan) were added on 2026-12-17. Week of 2026-12-21: add a release workflow and tag `v0.1.0` (branch `chore/release-workflow`). Week of 2026-12-28: add `roadmap.md` (branch `docs/roadmap`). The release branch is prepared locally; before tagging, rename `## [Unreleased]` in CHANGELOG.md to `## [0.1.0] - <date>`, because the release workflow takes its notes from that section. The roadmap is written that week from the open issues.

Launch (Part B of `docs/standards/11-wave-launch.md`) is done as of 2026-12-06:

- **B1 identity:** pass. Rewritten history force-pushed on 2026-12-06 (all four repos, every commit EthTobi, no AI attribution lines). Backups stay in `../history-backup-2026-12-04/*.bundle`.
- **B2 branches:** pass (only `main` on GitHub).
- **B3 testnet:** pass. Treasury `CD7Q44I7…SRLU` answers read calls; README has the deployment table.
- **B4 live site:** pass, on GitHub Pages instead of Vercel (owner's choice, see coopquorum-web `docs/DECISIONS.md`): https://coopquorum.github.io/coopquorum-web/. `pages.yml` in coopquorum-web redeploys on every push to `main`.
- **B5 live check:** pass on 2026-12-06: overview, members, proposal 3 and the wallet chooser load live testnet data with no console errors. Descriptions and SMS sign-up show "unavailable" there because the SMS bot is not hosted.
- **B6 threat model:** pass (linked from README and SECURITY.md in all three repos).
- **B7 metadata:** pass; the GitHub homepage of all three repos is the live site.
- **B8 readiness:** READY at 100% on 2026-12-04; its only warning (homepage) is now fixed.
- **B9 issues:** 15 open per repo.
- **B11 answers:** `../drips-application-answers.txt`, complete (no [PENDING] lines).
- **B12:** next, the owner (EthTobi) applies at https://drips.network/wave: sign in as EthTobi, install the Drips GitHub App on the coopquorum organization, apply the three repos and paste the answers file, then set each issue's complexity after approval.

Still open after launch: host the SMS bot (needs Postgres; not Vercel or Pages) and point `NEXT_PUBLIC_API_URL` in `pages.yml` at it; Lighthouse performance below the 90 budget on some pages.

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

- The live site is a static export (`NEXT_STATIC_EXPORT=1`, `NEXT_BASE_PATH=/coopquorum-web`). Any page that needs the server (dynamic route segments, route handlers, server actions) breaks the Pages build; pass ids in the query string instead, as `/proposal?id=N` does.

## Do not change without asking

- The repo and organization names.
- Commit identity: EthTobi only (`294755310+EthTobi@users.noreply.github.com`).
