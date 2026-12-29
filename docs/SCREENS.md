# coopquorum-web specification

The public surface of this repo: its routes, what each screen shows, what it lets the user do, and how contract errors read to users. Change this file first, in its own commit, then the code, then the tests.

Seeded from the CoopQuorum project plan on 2026-11-28 and completed at milestone M0 on 2026-11-30. The contract surface it builds on is [`coopquorum-contracts/SPEC.md`](https://github.com/coopquorum/coopquorum-contracts/blob/main/SPEC.md).

## Who uses it

- **Members**, mostly on low-end Android phones with Freighter, xBull or LOBSTR. They check the balance, read proposals and vote.
- **Treasurer and committee**, on a phone or a borrowed laptop. They create proposals, execute passed ones, and run onboarding days.
- Members without smartphones never use the web app. They vote by SMS.

## Configuration

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet` until the mainnet milestone |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | Soroban RPC endpoint |
| `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` | Network passphrase |
| `NEXT_PUBLIC_TREASURY_ID` | The treasury contract id this deployment serves (`C...`) |
| `NEXT_PUBLIC_ASSET_CODE` | Display code of the treasury asset, for example `XLM` or `USDC` |
| `NEXT_PUBLIC_ASSET_DECIMALS` | Decimals of the asset, `7` for Stellar assets |
| `NEXT_PUBLIC_API_URL` | Base URL of the SMS bot's HTTP API, which hosts the description store (see below) and phone hashing for onboarding |

One deployment serves one treasury. A co-operative that wants its own deployment sets these variables.

## Routes

| Route | Screen | Needs a wallet |
| --- | --- | --- |
| `/` | Treasury overview | No (the dues card needs one) |
| `/try` | Try to take the money | No |
| `/proposals` | Proposals list | No |
| `/proposals/new` | Create proposal | Yes, a member's |
| `/proposal?id=N` | Proposal detail | Only to vote, cancel or execute |
| `/members` | Members | No |
| `/onboarding` | SMS registration helper | Yes, the member's |

### `/`: Treasury overview

The one job of the app's main screen is to show how much the co-op has and where it went.

- Treasury balance, in large figures, in the asset (from `balance()`).
- When a wallet is connected: "You have paid X in dues" (from `dues_paid`), and a "Pay dues" form that calls `pay_dues`.
- Members count, and the rules in plain words: "Proposals need N% of members to vote and M% of votes to be yes. Voting lasts D days; payments go out H hours after voting ends."
- Recent payments: from `paid` events, newest first, with the recipient, the amount, a link to the proposal and the date.
- A link to the proposals that are open for voting now.
- Under the balance, a link to `/try`.

### `/try`: Try to take the money

Lets a visitor without a wallet see the contract enforce its rules. Each try is a simulation of a real call against the live treasury: nothing is signed or sent, and nothing changes.

- The treasury balance, read again after every try.
- Up to three tries, built from the treasury's own proposals (`lib/attempts.ts`). A try with no matching proposal is left out; with no proposals at all, the screen says so.
  - **Unapproved:** `execute` on the newest proposal that is rejected, expired, cancelled or still voting.
  - **Repeat:** `execute` on the newest proposal that has already been carried out.
  - **Stranger:** `vote` on the newest proposal, from a throwaway account that is not a member.
- The result shows whether the contract refused, its message from the table below, and the call with the error's name. If the contract would allow the call, the screen says that instead; it never assumes a refusal.
- A link to the contract on stellar.expert (testnet and mainnet).

### `/proposals`: Proposals list

- Every proposal from `0` to `next_proposal_id() - 1`, newest first, paginated 20 at a time.
- Each row shows a one-line summary of the kind (for example "Pay 120 XLM to G...ABCD"), the status from `status(id)`, and a turnout bar for `yes + no` against `eligible`, with the quorum mark.
- A countdown for proposals that are still voting, or the time left to execute ones that have passed.
- Filter tabs: Voting, Passed, Closed (Rejected, Expired, Executed, Cancelled).

### `/proposals/new`: Create proposal

- The connected wallet must be a member (`is_member`). If it isn't, the screen says so instead of showing the form.
- Kind picker:
  - **Payment:** recipient address and amount.
  - **Add member** or **Remove member:** an address.
  - **Change rules:** quorum %, approval %, voting days, delay hours, SMS relay address or none.
- Title and description text, which are required. The description is stored off-chain, and its sha256 becomes `description_hash`.
- A review step before signing that shows exactly what will happen, for example: "If this passes, the treasury pays 120 XLM to G...ABCD."
- After signing, the screen goes to the new proposal's page.

### `/proposal?id=N`: Proposal detail

- Title and description, fetched from the description store and checked against `description_hash`. On a mismatch the screen shows "This description does not match what was proposed" and does not render the text.
- Kind summary, proposer, created, voting ends, executable from, and expires.
- Tally: yes, no, turnout against quorum, and approval against the threshold. Shows whether it passes now.
- Actions, each shown only when it would succeed:
  - **Vote yes / Vote no:** while voting, if the wallet is an eligible member who has not voted (`has_voted`).
  - **Cancel:** the proposer, while voting.
  - **Execute:** anyone, when the status is `Passed` and `now >= executable_at`.
- A "Voted by SMS" mark on votes whose `voted` event has `via_sms: true`.

### `/members`: Members

- Every address in `members()`, with dues paid and whether a phone is registered for SMS (yes or no only; the hash is never shown).
- A search box filters by address.

### `/onboarding`: SMS registration helper

Used by the committee at an in-person onboarding day.

1. The member connects their own wallet, or signs on the committee's device with their own key.
2. The committee types the member's phone number in international format.
3. The app sends the number to the SMS bot's `POST /v1/phone-hash` at `NEXT_PUBLIC_API_URL` (see `coopquorum-sms-bot/docs/API.md`) and shows the returned `last4` for the member to confirm out loud. The hash is keyed with a secret only the bot holds, so the browser cannot compute it. The bot needs the committee's onboarding token: the committee types it once when the screen opens, and the app keeps it in memory only, never in storage, a URL or a log. The raw number is sent only in that one request and is never stored or logged by the app.
   - A `401` from the bot shows "That onboarding code is wrong" and asks for the code again. A `400 INVALID_PHONE` shows "Check the number: include the country code, for example +234 803 123 4567". A `429` shows "Too many numbers in a minute. Wait a moment and try again."
4. The member signs `register_phone`. The screen then confirms: "Phone ending 4821 can now vote by SMS."
5. An "Unregister" button calls `unregister_phone`, for a lost phone or a SIM swap.

## Description store

A proposal's description is a JSON document `{ "title": string, "body": string }`, serialized as canonical JSON (keys sorted, no extra whitespace). Its sha256 is the on-chain `description_hash`. The store is a small HTTP API at `NEXT_PUBLIC_API_URL`:

| Method | Path | Body or response |
| --- | --- | --- |
| `PUT` | `/descriptions/<hex sha256>` | The JSON document. The server checks that the hash matches before storing it. |
| `GET` | `/descriptions/<hex sha256>` | The JSON document, or 404 |

The web app always re-checks the hash of what it gets back. Which service hosts this store is decided at M2 and recorded in `docs/DECISIONS.md`.

## Contract errors in plain words

Every contract error code maps to a message in `messages/en.json` under `errors.<Name>`. The app never shows a raw code. If an error has no message, the app shows `errors.Unknown` with the code.

| Code | Name | Message |
| --- | --- | --- |
| 1 | `InvalidConfig` | These rules are not allowed. Quorum must be 0.01–100%, approval more than 50%, voting 1 hour to 30 days, delay at most 7 days. |
| 2 | `NotMember` | This wallet is not a member of the co-op. |
| 3 | `InvalidAmount` | Enter an amount greater than zero. |
| 4 | `TooManyOpenProposals` | You already have 3 proposals open for voting. Wait for one to close, or cancel one. |
| 5 | `ProposalNotFound` | There is no proposal with this number. |
| 6 | `VotingClosed` | Voting on this proposal has closed. |
| 7 | `AlreadyVoted` | You have already voted on this proposal. |
| 8 | `NotRelay` | Only the co-op's SMS relay can do this. |
| 9 | `NotRegisteredForSms` | This member has no phone registered for SMS voting. |
| 10 | `ReplayedNonce` | This SMS vote was already used. |
| 11 | `NotPassed` | This proposal did not pass, so it cannot be carried out. |
| 12 | `DelayNotElapsed` | This proposal passed. It can be carried out after the waiting period. |
| 13 | `AlreadyExecuted` | This proposal has already been carried out. |
| 14 | `InsufficientFunds` | The treasury does not have enough funds for this payment yet. |
| 15 | `NotProposer` | Only the member who made this proposal can cancel it. |
| 16 | `AlreadyMember` | This address is already a member. |
| 17 | `TargetNotMember` | This address is not a member. |
| 18 | `MemberLimitReached` | The co-op has reached the limit of 500 members. |
| 19 | `LastMember` | The last member cannot be removed. |
| 20 | `NotEligible` | You joined after this proposal was made, so you cannot vote on it. |
| 21 | `VotingNotEnded` | Voting is still open. It can be carried out once voting ends. |
| 22 | `ProposalExpired` | This proposal passed but was not carried out within 14 days, so it has expired. |
| 23 | `ProposalCancelled` | This proposal was cancelled. |
| 24 | `PhoneAlreadyRegistered` | This phone number is already registered to another member. |

## Formatting rules (`lib/format.ts`)

- Amounts are `bigint` in the asset's smallest unit and are never converted to floating point. They display with the asset's decimals, trailing zeros trimmed, and thousands separators, for example `1,234.5 XLM`.
- User-entered amounts are parsed from a decimal string into `bigint`. Input with more decimals than the asset allows is rejected, not rounded.
- Addresses display as the first 4 and last 4 characters (`GABC…WXYZ`), with the full address in `title` and a copy button.
- Durations display as the largest two units ("2 days 3 hours", "45 minutes"). Timestamps display as local dates.
- Basis points display as a percent with up to 2 decimals (`5001` → `50.01%`).

## Network module (`lib/stellar.ts`)

The only module that talks to the network. It holds the RPC client, the treasury client (generated bindings, added at M2) and the wallet kit, and it reads its configuration from the variables above. Screens call its functions and never build RPC requests themselves.
