import { notFound } from "next/navigation";
import { ProposalDetail } from "@/components/ProposalDetail";
import { TreasuryGate } from "@/components/TreasuryGate";

const U64_MAX = (1n << 64n) - 1n;

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,20}$/.test(id) || BigInt(id) > U64_MAX) notFound();
  return (
    <article>
      <TreasuryGate>
        <ProposalDetail id={BigInt(id)} />
      </TreasuryGate>
    </article>
  );
}
