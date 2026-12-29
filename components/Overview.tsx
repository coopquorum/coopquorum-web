"use client";

import Link from "next/link";
import { Address } from "@/components/Address";
import { DuesCard } from "@/components/DuesCard";
import { LoadState } from "@/components/LoadState";
import { Money } from "@/components/Money";
import { idsNewestFirst, mapLimit } from "@/lib/pool";
import { fill, rulesSentence } from "@/lib/present";
import { proposalHref } from "@/lib/routes";
import { useTreasury } from "@/lib/treasury-context";
import { useAsync } from "@/lib/use-async";
import messages from "@/messages/en.json";

const t = messages.overview;

/**
 * The treasury overview. It also renders before the treasury API has loaded
 * (as `TreasuryGate`'s placeholder), showing same-size placeholders, so the
 * page does not move when the numbers arrive.
 */
export function Overview() {
  const api = useTreasury().services?.api ?? null;
  const ready = api !== null;

  // Three independent loads, so the balance and the rules appear without
  // waiting for every proposal's status.
  const summary = useAsync(
    async () => {
      const [balance, members] = await Promise.all([api!.balance(), api!.members()]);
      return { balance, members: members.length };
    },
    [api],
    ready,
  );
  const config = useAsync(() => api!.config(), [api], ready);
  const voting = useAsync(
    async () => {
      const statuses = await mapLimit(idsNewestFirst(await api!.nextProposalId()), 6, (id) => api!.status(id));
      return statuses.filter((s) => s === "Voting").length;
    },
    [api],
    ready,
  );
  const payments = useAsync(async () => (await api!.recentPayments()).slice(0, 10), [api], ready);

  return (
    <div className="space-y-8">
      {/* Each block keeps its loaded size while it loads, so nothing below moves. */}
      <section aria-labelledby="balance-label" className="space-y-1">
        <h1 id="balance-label" className="text-furrow">
          {t.balance}
        </h1>
        <LoadState loading={false} error={summary.error} reload={summary.reload}>
          {summary.data ? (
            <>
              <p className="text-figure font-semibold" data-testid="balance">
                <Money units={summary.data.balance} />
              </p>
              <p className="text-furrow">
                {summary.data.members === 1 ? t.member : fill(t.members, { count: summary.data.members })}
              </p>
            </>
          ) : null}
        </LoadState>
        {!summary.data && !summary.error ? <Placeholder lines={["text-figure", ""]} /> : null}
        <p className="flex flex-wrap items-center gap-x-2">
          {messages.try.homeLead}
          <Link href="/try" className="inline-flex min-h-11 items-center font-bold text-field underline">
            {messages.try.homeLink}
          </Link>
        </p>
      </section>

      {ready ? (
        <DuesCard
          onPaid={() => {
            summary.reload();
            payments.reload();
          }}
        />
      ) : null}

      <section className="rounded border border-furrow/40 p-4 md:p-6">
        <p className="font-bold">
          {voting.data === undefined
            ? messages.common.loading
            : voting.data === 0
              ? t.openVotingNone
              : voting.data === 1
                ? t.openVotingOne
                : fill(t.openVoting, { count: voting.data })}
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
        <LoadState loading={false} error={config.error} reload={config.reload}>
          {config.data ? (
            <p className="max-w-prose">{rulesSentence(config.data)}</p>
          ) : (
            <Placeholder lines={["", "", ""]} />
          )}
        </LoadState>
      </section>

      <section className="space-y-3">
        <h2 className="figures text-h2 font-semibold">{t.payments}</h2>
        <LoadState loading={false} error={payments.error} reload={payments.reload}>
          {!payments.data && !payments.error ? <Placeholder lines={["", "", ""]} /> : null}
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
                      <Link href={proposalHref(p.id)} className="underline">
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

/** Grey bars the height of the lines they stand in for, read as "Loading…". */
function Placeholder({ lines }: { lines: string[] }) {
  return (
    <div className="space-y-1">
      <span aria-live="polite" className="sr-only">
        {messages.common.loading}
      </span>
      {lines.map((size, i) => (
        <p key={i} aria-hidden="true" className={size}>
          <span className="inline-block w-48 max-w-full animate-pulse rounded-sm bg-husk">&nbsp;</span>
        </p>
      ))}
    </div>
  );
}
