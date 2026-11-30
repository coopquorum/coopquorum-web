# Decisions

Architecture and product decisions for this repo, newest first. Add an entry whenever a choice is made that the PRD, SPEC or standards do not already settle. Never edit an old entry; if a decision changes, add a new entry that supersedes it.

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
