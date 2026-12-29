// Picks what a visitor can try on /try (docs/SCREENS.md) from the treasury's
// own proposals, so every try is about something real.

import { idsNewestFirst, mapLimit } from "./pool";
import type { Attempt, TreasuryApi } from "./stellar";
import type { Proposal, ProposalStatus } from "./treasury";

export interface Try {
  key: "unapproved" | "repeat" | "stranger";
  attempt: Attempt;
  proposal: Proposal;
  status: ProposalStatus;
}

const UNAPPROVED: readonly ProposalStatus[] = ["Rejected", "Expired", "Cancelled", "Voting"];

export async function findTries(api: TreasuryApi): Promise<Try[]> {
  const ids = idsNewestFirst(await api.nextProposalId());
  const statuses = await mapLimit(ids, 6, (id) => api.status(id));
  const picks = [
    { key: "unapproved", call: "execute", at: statuses.findIndex((s) => UNAPPROVED.includes(s)) },
    { key: "repeat", call: "execute", at: statuses.indexOf("Executed") },
    { key: "stranger", call: "vote", at: ids.length > 0 ? 0 : -1 },
  ] as const;
  return Promise.all(
    picks
      .filter(({ at }) => at >= 0)
      .map(async ({ key, call, at }) => {
        const id = ids[at]!;
        return { key, attempt: { call, id }, proposal: await api.proposal(id), status: statuses[at]! };
      }),
  );
}
