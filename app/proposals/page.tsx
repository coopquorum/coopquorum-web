import type { Metadata } from "next";
import { ProposalList } from "@/components/ProposalList";
import { TreasuryGate } from "@/components/TreasuryGate";
import messages from "@/messages/en.json";

export const metadata: Metadata = { title: `${messages.proposals.title} · ${messages.app.name}` };

export default function ProposalsPage() {
  return (
    <article className="space-y-6">
      <h1 className="figures text-h1 font-semibold">{messages.proposals.title}</h1>
      <TreasuryGate>
        <ProposalList />
      </TreasuryGate>
    </article>
  );
}
