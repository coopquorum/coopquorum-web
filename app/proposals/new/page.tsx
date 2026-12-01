import type { Metadata } from "next";
import { CreateProposal } from "@/components/CreateProposal";
import { TreasuryGate } from "@/components/TreasuryGate";
import messages from "@/messages/en.json";

export const metadata: Metadata = { title: `${messages.create.title} · ${messages.app.name}` };

export default function NewProposalPage() {
  return (
    <article className="space-y-6">
      <h1 className="figures text-h1 font-semibold">{messages.create.title}</h1>
      <TreasuryGate>
        <CreateProposal />
      </TreasuryGate>
    </article>
  );
}
