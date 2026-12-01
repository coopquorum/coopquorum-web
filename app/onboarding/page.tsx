import type { Metadata } from "next";
import { Onboarding } from "@/components/Onboarding";
import { TreasuryGate } from "@/components/TreasuryGate";
import messages from "@/messages/en.json";

export const metadata: Metadata = { title: `${messages.onboarding.title} · ${messages.app.name}` };

export default function OnboardingPage() {
  return (
    <article className="space-y-6">
      <h1 className="figures text-h1 font-semibold">{messages.onboarding.title}</h1>
      <p className="max-w-prose">{messages.onboarding.lead}</p>
      <TreasuryGate>
        <Onboarding />
      </TreasuryGate>
    </article>
  );
}
