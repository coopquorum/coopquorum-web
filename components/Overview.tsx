"use client";

import Link from "next/link";
import { Address } from "@/components/Address";
import { DuesCard } from "@/components/DuesCard";
import { LoadState } from "@/components/LoadState";
import { Money } from "@/components/Money";
import { idsNewestFirst, mapLimit } from "@/lib/pool";
import { fill, rulesSentence } from "@/lib/present";
import { useApi } from "@/lib/treasury-context";
import { useAsync } from "@/lib/use-async";
import messages from "@/messages/en.json";

const t = messages.overview;

export function Overview() {
  const api = useApi();

  const summary = useAsync(
    async () => {
      const [balance, members, config, count] = await Promise.all([
        api.balance(),
        api.members(),
        api.config(),
        api.nextProposalId(),
      ]);
      const statuses = await mapLimit(idsNewestFirst(count), 6, (id) => api.status(id));
      return { balance, members: members.length, config, voting: statuses.filter((s) => s === "Voting").length };
    },
    [api],
  );
  const payments = useAsync(async () => (await api.recentPayments()).slice(0, 10), [api]);

  return (
    <div className="space-y-8">
      <LoadState loading={summary.loading && !summary.data} error={summary.error} reload={summary.reload}>
        {summary.data ? (
          <>
            <section aria-labelledby="balance-label" className="space-y-1">
              <h1 id="balance-label" className="text-furrow">
                {t.balance}
              </h1>
              <p className="text-figure font-semibold" data-testid="balance">
                <Money units={summary.data.balance} />
              </p>
              <p className="text-furrow">
                {summary.data.members === 1 ? t.member : fill(t.members, { count: summary.data.members })}
              </p>
            </section>

            <DuesCard
              onPaid={() => {
                summary.reload();
                payments.reload();
              }}
            />

            <section className="rounded border border-furrow/40 p-4 md:p-6">
              <p className="font-bold">
                {summary.data.voting === 0
                  ? t.openVotingNone
                  : summary.data.voting === 1
                    ? t.openVotingOne
                    : fill(t.openVoting, { count: summary.data.voting })}
              </p>
              <Link
                href="/proposals"
                className="mt-3 inline-flex min-h-11 items-center rounded bg-field px-4 font-bold text-on-field"
              >
                {t.seeProposals}
              </Link>
            </section>

            <section className="space-y-2">
              <h2 className="figures text-h2 font-semibold">{t.rules}</h2>
              <p className="max-w-prose">{rulesSentence(summary.data.config)}</p>
            </section>
          </>
        ) : null}
      </LoadState>

      <section className="space-y-3">
        <h2 className="figures text-h2 font-semibold">{t.payments}</h2>
        <LoadState loading={payments.loading && !payments.data} error={payments.error} reload={payments.reload}>
          {payments.data && payments.data.length === 0 ? <p className="text-furrow">{t.paymentsNone}</p> : null}
          {payments.data && payments.data.length > 0 ? (
            <>
              <ul className="divide-y divide-furrow/30 border-y border-furrow/30">
                {payments.data.map((p) => (
                  <li key={`${p.id}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                    <span>
                      <Money units={p.amount} className="font-semibold" /> → <Address value={p.to} />
                    </span>
                    <span className="text-small text-furrow">
                      <Link href={`/proposals/${p.id}`} className="underline">
                        {fill(t.proposalLink, { id: `${p.id}` })}
                      </Link>{" "}
                      · {p.closedAt.toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-small text-furrow">{t.paymentsNote}</p>
            </>
          ) : null}
        </LoadState>
      </section>
    </div>
  );
}
