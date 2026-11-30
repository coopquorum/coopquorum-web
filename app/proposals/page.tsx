import type { Metadata } from "next";
import Link from "next/link";
import { ProposalList } from "@/components/ProposalList";
import { TreasuryGate } from "@/components/TreasuryGate";
import messages from "@/messages/en.json";

export const metadata: Metadata = { title: `${messages.proposals.title} · ${messages.app.name}` };

export default function ProposalsPage() {
  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="figures text-h1 font-semibold">{messages.proposals.title}</h1>
        <Link href="/proposals/new" className="inline-flex min-h-11 items-center rounded bg-field px-4 font-bold text-on-field">
          {messages.create.link}
        </Link>
      </div>
      <TreasuryGate>
        <ProposalList />
      </TreasuryGate>
    </article>
  );
}
