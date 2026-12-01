"use client";

import Link from "next/link";
import { Address } from "@/components/Address";
import { LoadState } from "@/components/LoadState";
import { ProposalActions } from "@/components/ProposalActions";
import { StatusTag } from "@/components/StatusTag";
import { TurnoutBar } from "@/components/TurnoutBar";
import { appConfig } from "@/lib/config";
import type { DescriptionError } from "@/lib/descriptions";
import { formatBps } from "@/lib/format";
import { fill, formatTimestamp, kindEffect, kindSummary, timeLine } from "@/lib/present";
import { useApi, useServices } from "@/lib/treasury-context";
import { BPS, type Proposal, type ProposalStatus, expiresAt, meetsPassRule } from "@/lib/treasury";
import { useAsync } from "@/lib/use-async";
import messages from "@/messages/en.json";

const t = messages.proposal;

function pct(n: number, of: number): string {
  return of === 0 ? "0%" : formatBps(Math.floor((n * BPS) / of));
}

export function ProposalDetail({ id }: { id: bigint }) {
  const api = useApi();

  const main = useAsync(async () => {
    const [p, status, now] = await Promise.all([api.proposal(id), api.status(id), api.now()]);
    return { p, status, now };
  }, [api, id]);

  if ((main.error as { contractCode?: number } | undefined)?.contractCode === 5) {
    return <p role="alert">{t.notFound}</p>;
  }

  return (
    <LoadState loading={main.loading && !main.data} error={main.error} reload={main.reload}>
      {main.data ? <Loaded id={id} {...main.data} onChange={main.reload} /> : null}
    </LoadState>
  );
}

function Loaded({
  id,
  p,
  status,
  now,
  onChange,
}: {
  id: bigint;
  p: Proposal;
  status: ProposalStatus;
  now: bigint;
  onChange: () => void;
}) {
  const { api, store } = useServices();
  const { assetCode: code, assetDecimals: decimals } = appConfig();
  const asset = { code, decimals };

  const description = useAsync(() => store.get(p.descriptionHash), [store, p.descriptionHash]);
  const votes = useAsync(async () => api.votes(id, p.createdAt), [api, id, p.createdAt, p.yes, p.no]);

  const cast = p.yes + p.no;
  const when = timeLine(status, p, now, expiresAt(p));
  const desc = description.data;
  const descErr = description.error as DescriptionError | undefined;
  const passes = meetsPassRule(p);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-small text-furrow">{fill(t.title, { id: `${id}` })}</span>
          <StatusTag status={status} />
        </div>
        <h1 className="figures text-h1 font-semibold">{desc?.title ?? kindSummary(p.kind, asset)}</h1>
        {when ? <p className="text-harvest">{when}</p> : null}
      </header>

      <section className="space-y-3">
        {desc ? <p className="max-w-prose whitespace-pre-line">{desc.body}</p> : null}
        {descErr?.reason === "mismatch" ? (
          <p role="alert" className="rounded border border-clay p-3 text-clay">
            {t.descriptionMismatch}
          </p>
        ) : null}
        {descErr && descErr.reason !== "mismatch" ? <p className="text-furrow">{t.descriptionMissing}</p> : null}
        <p className="rounded bg-husk p-3 font-bold">{kindEffect(p.kind, asset)}</p>
      </section>

      <section className="space-y-3">
        <h2 className="figures text-h2 font-semibold">{t.tally}</h2>
        <TurnoutBar yes={p.yes} no={p.no} eligible={p.eligible} quorumBps={p.quorumBps} />
        <p>
          {fill(t.turnoutLine, { cast, eligible: p.eligible, pct: pct(cast, p.eligible), quorum: formatBps(p.quorumBps) })}
        </p>
        <p>{fill(t.approvalLine, { yes: p.yes, cast, pct: pct(p.yes, cast), approval: formatBps(p.approvalBps) })}</p>
        {status === "Voting" ? (
          <p className={passes ? "text-field" : "text-clay"}>{passes ? t.passesNow : t.failsNow}</p>
        ) : null}
      </section>

      <ProposalActions id={id} p={p} status={status} now={now} onChange={onChange} />

      <section>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr] sm:items-center">
          <dt className="text-furrow">{t.proposer}</dt>
          <dd>
            <Address value={p.proposer} />
          </dd>
          <dt className="text-furrow">{t.created}</dt>
          <dd>{formatTimestamp(p.createdAt)}</dd>
          <dt className="text-furrow">{t.votingEnds}</dt>
          <dd>{formatTimestamp(p.votingEndsAt)}</dd>
          <dt className="text-furrow">{t.executableFrom}</dt>
          <dd>{formatTimestamp(p.executableAt)}</dd>
          <dt className="text-furrow">{t.expires}</dt>
          <dd>{formatTimestamp(expiresAt(p))}</dd>
        </dl>
      </section>

      <section className="space-y-3">
        <h2 className="figures text-h2 font-semibold">{t.votes}</h2>
        <LoadState loading={votes.loading && !votes.data} error={votes.error} reload={votes.reload}>
          <ul className="divide-y divide-furrow/30 border-y border-furrow/30">
            {(votes.data ?? []).map((v) => (
              <li key={v.member} className="flex flex-wrap items-center justify-between gap-2 py-1">
                <Address value={v.member} />
                <span className="flex items-center gap-2">
                  {v.viaSms ? (
                    <span className="rounded-sm border border-furrow px-2 text-small text-furrow">{t.viaSms}</span>
                  ) : null}
                  <span className={`font-bold ${v.support ? "text-field" : "text-clay"}`}>
                    {v.support ? t.votedYes : t.votedNo}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-small text-furrow">{t.votesNote}</p>
        </LoadState>
      </section>

      <p>
        <Link href="/proposals" className="inline-flex min-h-11 items-center underline">
          ← {t.back}
        </Link>
      </p>
    </div>
  );
}
