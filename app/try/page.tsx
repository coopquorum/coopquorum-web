import type { Metadata } from "next";
import { TreasuryGate } from "@/components/TreasuryGate";
import { TryRules } from "@/components/TryRules";
import messages from "@/messages/en.json";

export const metadata: Metadata = {
  title: `${messages.try.title} · ${messages.app.name}`,
  description: messages.try.lead,
};

export default function TryPage() {
  return (
    <article className="space-y-10">
      <header className="space-y-3">
        <h1 className="figures text-figure font-semibold">{messages.try.title}</h1>
        <p className="max-w-prose">{messages.try.lead}</p>
      </header>
      <TreasuryGate>
        <TryRules />
      </TreasuryGate>
    </article>
  );
}
