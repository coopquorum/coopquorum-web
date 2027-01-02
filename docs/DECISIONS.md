# Decisions

Architecture and product decisions for this repo, newest first. Add an entry whenever a choice is made that the PRD, SPEC or standards do not already settle. Never edit an old entry; if a decision changes, add a new entry that supersedes it.

## 2027-01-02: ws raised to 8.23.4 and 7.5.16

- Status: accepted (raises the version in "viem's ws pinned to 8.23.1" below)
- Decision: The `viem` override of `ws` moves from 8.23.1 to 8.23.4, and the lock file takes 8.23.4 and 7.5.16 for the other copies, which their ranges already allow.
- Reason: Four new high-severity denial-of-service advisories (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr, GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525) cover `ws` 8 below 8.23.4 and 7 below 7.5.16.
- Consequences: Drop the override when the wallet kit's dependencies move to a `viem` that ships a patched `ws`.

## 2026-12-29: Visitors test the rules by simulation, on their own page

- Status: accepted
- Decision: `/try` simulates `execute` and `vote` against the live treasury from a throwaway account and shows the contract's own error. The tries are built from existing proposals.
- Reason: A visitor without a wallet could read the treasury but not see its rules enforced. A simulation runs the real contract code, costs nothing and cannot change state. A separate page keeps the overview's one job, showing members the balance.
- Consequences: The page depends on the treasury holding at least one proposal. A testnet reset needs a new demo treasury with a rejected and a carried-out proposal for all three tries to appear.

## 2026-12-29: axios pinned to 1.23.0 and es-toolkit to 1.53.1

- Status: accepted
- Decision: `package.json` overrides `axios` to 1.23.0 and `es-toolkit` to 1.53.1.
- Reason: Both had new high-severity advisories that failed the audit in CI. GHSA-6746-99mh-37fc affects `axios` below 1.21.0, and `@stellar/stellar-sdk` 17.4.0 pins exactly 1.20.0. GHSA-mc5p-3gj7-h877 affects `es-toolkit` below 1.53.1, which arrives only through the unused WalletConnect chain. `axios` does run in the app, so the override was checked against testnet RPC as well as the tests.
- Consequences: Drop the `axios` override when the Stellar SDK ships a patched version, and the `es-toolkit` one when the wallet kit does.

## 2026-12-06: Host the web app on GitHub Pages

- Status: accepted (organization owner)
- Context: The launch checklist (`docs/standards/11-wave-launch.md`, B4) names Vercel, which needs the owner to sign in to a separate account. Drips Wave does not require any particular host.
- Options: Vercel; GitHub Pages; no live site.
- Decision: GitHub Pages at https://coopquorum.github.io/coopquorum-web/, built by `.github/workflows/pages.yml` on every push to `main`.
- Reason: No extra account, free, redeploys itself, and the app already talks to Soroban RPC from the browser. The only server-rendered page was `/proposals/[id]`; it is now `/proposal?id=N`.
- Consequences: `NEXT_STATIC_EXPORT=1` and `NEXT_BASE_PATH` drive the export; `scripts/flatten-export-segments.mjs` works around Next 16 writing nested prefetch files. The site has no `NEXT_PUBLIC_API_URL` until the SMS bot is hosted, so descriptions and phone sign-up show their "unavailable" messages there.

## 2026-11-30: Wallets through Stellar Wallets Kit, six browser wallets, zod pinned

- Status: accepted
- Decision: `@creit.tech/stellar-wallets-kit` 2.8.0, loaded only when someone taps "Connect wallet", with the Varial (Freighter), xBull, Albedo, LOBSTR, Rabet and Hana modules. Ledger, Trezor and WalletConnect are not enabled. `package.json` overrides `zod` to 4.6.7.
- Reason: The architecture standard requires the kit. The kit depends on Reown AppKit and WalletConnect, which bring zod 3.x, and every zod below 4.6.6 has a high-severity memory-exhaustion advisory (no patched 3.x exists). The app never imports those modules (the production build contains no Reown or WalletConnect code), so forcing zod 4.6.7 removes the advisory without changing anything that runs.
- Consequences: If WalletConnect or a hardware wallet is enabled later, test it with zod 4 first, or drop the override once the kit moves to a fixed zod. `npm audit --omit=dev --audit-level=high` passes; 19 low or moderate advisories remain in the same unused chain.

## 2026-12-04: viem's ws pinned to 8.23.1

- Status: accepted
- Decision: `package.json` overrides `ws` to 8.23.1 inside `viem` only (`"overrides": { "viem": { "ws": "8.23.1" } }`).
- Reason: GHSA-37g9-w4hg-h9qr (high: memory exhaustion through unbounded pong replies) affects `ws` 8.0.0 to 8.22.x, and `viem` 2.58.8 pins exactly 8.21.0. `viem` arrives through the same unused WalletConnect chain as the zod override above, so the app never runs it. The patch release is API-compatible. Every other copy of `ws` in the tree is already patched.
- Consequences: Drop the override when the wallet kit's dependencies move to a `viem` that ships a patched `ws`. `npm audit --omit=dev --audit-level=high` passes again; low and moderate advisories remain in the unused chain.

## 2026-11-30: History comes from RPC events, within their retention

- Status: accepted
- Decision: "Recent payments" and "Voted by SMS" marks read `paid` and `voted` events straight from Stellar RPC, paging with its cursor. There is no indexer at M2.
- Reason: RPC keeps about 7 days of events on testnet, which covers a voting period and the screens that need history now, with nothing extra to run or trust.
- Consequences: Payments older than the retention window disappear from the overview, and a full scan takes about 12 requests (5 seconds on testnet). `votes(id, createdAt)` scans only from a proposal's creation. An indexer that stores events is a starter issue for when co-ops need full history.

## 2026-11-30: The SMS bot hosts the description store

- Status: accepted (supersedes the host question in "Description store contract" below)
- Decision: `PUT/GET /descriptions/<hash>` is served by `coopquorum-sms-bot`, at `NEXT_PUBLIC_API_URL`.
- Reason: The bot already runs PostgreSQL and needs the descriptions to reply to `LIST` over SMS. One service is less for a co-op to deploy than a separate store or an IPFS pinning account.
- Consequences: The bot must allow the web origin through CORS (its `docs/API.md`). The browser still re-hashes every description, so the bot cannot change what a proposal says.

## 2026-11-30: Front-end stack pins

- Status: accepted
- Decision: Next.js 16.4 (App Router), React 19.3, Tailwind CSS 4.3, TypeScript 6.0.3, ESLint 9.39 with `eslint-config-next`, and Vitest 5 with jsdom and Testing Library.
- Reason: TypeScript 7 and ESLint 10 are out, but `typescript-eslint` supports TypeScript below 6.1 and the React ESLint plugins support ESLint up to 9. Pinning those two one major version back keeps `npm run lint` working with no peer-dependency overrides.
- Consequences: Upgrade TypeScript and ESLint together once `typescript-eslint` and `eslint-plugin-react` support the new majors.

## 2026-11-30: Typefaces and palette

- Status: accepted
- Decision: Atkinson Hyperlegible (body) and Fraunces (headings and figures), self-hosted with `next/font`, and the seven-colour palette in `docs/DESIGN.md`.
- Reason: Legibility on small screens for second-language readers, and a "ledger book" feel that fits a co-op treasury. Every text pair is computed to pass WCAG 2.2 AA in both themes.

## 2026-11-30: Description store contract

- Status: accepted (host decided at M2)
- Decision: Proposal descriptions are canonical JSON `{title, body}` addressed by sha256, behind `PUT/GET /descriptions/<hash>`, as specified in `docs/SCREENS.md`.
- Reason: The contract stores only the hash. Content addressing means any host (IPFS pinning, the SMS bot's service, object storage) can serve the text, and the browser can verify it.
- Consequences: M2 picks the host and records it here.

## 2026-11-28: Project and repo names

- Status: accepted
- Context: The first names proposed were already used on GitHub.
- Options: keep the original names; choose new names that are free.
- Decision: `coopquorum` for the organization and `coopquorum-web` for this repo.
- Reason: on 2026-11-28 no GitHub account, organization or repo used the name, and no Stellar Wave repo did.
- Consequences: re-check right before creating the organization; names can be taken at any time.
