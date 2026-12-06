"use client";

import { useSearchParams } from "next/navigation";
import { ProposalDetail } from "@/components/ProposalDetail";
import { TreasuryGate } from "@/components/TreasuryGate";
import { parseProposalId } from "@/lib/routes";
import messages from "@/messages/en.json";

/** Reads `?id=` in the browser and shows that proposal. */
export function ProposalFromQuery() {
  const id = parseProposalId(useSearchParams().get("id"));
  if (id === undefined) return <p role="alert">{messages.proposal.notFound}</p>;
  return (
    <TreasuryGate>
      <ProposalDetail id={id} />
    </TreasuryGate>
  );
}
