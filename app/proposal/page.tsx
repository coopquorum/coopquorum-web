import { Suspense } from "react";
import { ProposalFromQuery } from "@/components/ProposalFromQuery";

export default function ProposalPage() {
  return (
    <article>
      <Suspense>
        <ProposalFromQuery />
      </Suspense>
    </article>
  );
}
