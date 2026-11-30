import type { Metadata } from "next";
import { MemberList } from "@/components/MemberList";
import { TreasuryGate } from "@/components/TreasuryGate";
import messages from "@/messages/en.json";

export const metadata: Metadata = { title: `${messages.members.title} · ${messages.app.name}` };

export default function MembersPage() {
  return (
    <article className="space-y-6">
      <h1 className="figures text-h1 font-semibold">{messages.members.title}</h1>
      <TreasuryGate>
        <MemberList />
      </TreasuryGate>
    </article>
  );
}
