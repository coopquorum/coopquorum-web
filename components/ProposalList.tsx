"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LoadState } from "@/components/LoadState";
import { StatusTag } from "@/components/StatusTag";
import { TurnoutBar } from "@/components/TurnoutBar";
import { appConfig } from "@/lib/config";
import { idsNewestFirst, mapLimit } from "@/lib/pool";
import { type StatusTab, fill, kindSummary, statusTab, timeLine } from "@/lib/present";
import { proposalHref } from "@/lib/routes";
import { useApi } from "@/lib/treasury-context";
import { expiresAt } from "@/lib/treasury";
import { useAsync } from "@/lib/use-async";
import messages from "@/messages/en.json";

const PAGE = 20;
const t = messages.proposals;
const TABS: { id: StatusTab; label: string }[] = [
  { id: "voting", label: t.tabVoting },
  { id: "passed", label: t.tabPassed },
  { id: "closed", label: t.tabClosed },
];

export function ProposalList() {
  const api = useApi();
  const { assetCode: code, assetDecimals: decimals } = appConfig();
  const [tab, setTab] = useState<StatusTab>("voting");
  const [page, setPage] = useState(0);

  const index = useAsync(async () => {
    const ids = idsNewestFirst(await api.nextProposalId());
    const statuses = await mapLimit(ids, 6, (id) => api.status(id));
    return { ids, statuses, now: await api.now() };
  }, [api]);

  const inTab = useMemo(() => {
    if (!index.data) return [];
    return index.data.ids
      .map((id, i) => ({ id, status: index.data!.statuses[i]! }))
      .filter((r) => statusTab(r.status) === tab);
  }, [index.data, tab]);
  const pages = Math.max(1, Math.ceil(inTab.length / PAGE));
  const shown = inTab.slice(page * PAGE, page * PAGE + PAGE);

  const rows = useAsync(
    async () => mapLimit(shown, 6, async (r) => ({ ...r, p: await api.proposal(r.id) })),
    [api, index.data, tab, page],
    index.data !== undefined,
  );

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label={t.title} className="flex gap-2 border-b border-furrow/40">
        {TABS.map((x) => {
          const count = index.data ? index.data.statuses.filter((s) => statusTab(s) === x.id).length : null;
          return (
            <button
              key={x.id}
              role="tab"
              type="button"
              aria-selected={tab === x.id}
              onClick={() => {
                setTab(x.id);
                setPage(0);
              }}
              className={`-mb-px min-h-11 border-b-2 px-3 font-bold ${tab === x.id ? "border-soil" : "border-transparent text-furrow"}`}
            >
              {x.label}
              {count === null ? "" : ` (${count})`}
            </button>
          );
        })}
      </div>

      <LoadState loading={index.loading || rows.loading} error={index.error ?? rows.error} reload={index.reload}>
        {shown.length === 0 ? <p className="text-furrow">{t.none}</p> : null}
        <ul className="space-y-3" role="tabpanel">
          {(rows.data ?? []).map(({ id, status, p }) => {
            const when = timeLine(status, p, index.data!.now, expiresAt(p));
            return (
              <li key={`${id}`}>
                <Link
                  href={proposalHref(id)}
                  className="block space-y-2 rounded border border-furrow/40 p-4 hover:border-soil"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-small text-furrow">{fill(t.number, { id: `${id}` })}</span>
                    <StatusTag status={status} />
                  </div>
                  <p className="font-bold">{kindSummary(p.kind, { code, decimals })}</p>
                  <TurnoutBar yes={p.yes} no={p.no} eligible={p.eligible} quorumBps={p.quorumBps} />
                  {when ? <p className="text-small text-harvest">{when}</p> : null}
                </Link>
              </li>
            );
          })}
        </ul>
        {pages > 1 ? (
          <nav className="flex items-center justify-between" aria-label={fill(messages.common.page, { page: page + 1, pages })}>
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((n) => n - 1)}
              className="min-h-11 rounded border border-furrow px-4 disabled:opacity-40"
            >
              {messages.common.previous}
            </button>
            <span className="text-small text-furrow">{fill(messages.common.page, { page: page + 1, pages })}</span>
            <button
              type="button"
              disabled={page + 1 >= pages}
              onClick={() => setPage((n) => n + 1)}
              className="min-h-11 rounded border border-furrow px-4 disabled:opacity-40"
            >
              {messages.common.next}
            </button>
          </nav>
        ) : null}
      </LoadState>
    </div>
  );
}
