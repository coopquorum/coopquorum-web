"use client";

import Link from "next/link";
import { useState } from "react";
import { LoadState } from "@/components/LoadState";
import { Money } from "@/components/Money";
import { type Try, findTries } from "@/lib/attempts";
import { appConfig } from "@/lib/config";
import { errorMessage, errorName } from "@/lib/contract-errors";
import { errorText, fill, kindSummary, statusLabel } from "@/lib/present";
import { explorerHref } from "@/lib/routes";
import { useApi } from "@/lib/treasury-context";
import { useAsync } from "@/lib/use-async";
import messages from "@/messages/en.json";

const t = messages.try;

/** The tries on /try: each one asks the live contract to break its own rules. */
export function TryRules() {
  const api = useApi();
  const { network, treasuryId } = appConfig();
  const [tried, setTried] = useState(false);
  const balance = useAsync(() => api.balance(), [api]);
  const tries = useAsync(() => findTries(api), [api]);
  const explorer = treasuryId ? explorerHref(network, treasuryId) : undefined;

  return (
    <div className="space-y-10">
      <section aria-labelledby="purse-label">
        <h2 id="purse-label" className="text-furrow">
          {tried ? t.balanceAfter : t.balance}
        </h2>
        <LoadState loading={false} error={balance.error} reload={balance.reload}>
          <p className="mt-2 text-purse font-semibold" data-testid="purse">
            {balance.data === undefined ? (
              <span className="inline-block w-2/3 animate-pulse rounded-sm bg-husk">
                <span className="sr-only">{messages.common.loading}</span>&nbsp;
              </span>
            ) : (
              <Money units={balance.data} className="max-sm:whitespace-normal" />
            )}
          </p>
        </LoadState>
      </section>

      <LoadState loading={!tries.data && tries.loading} error={tries.error} reload={tries.reload}>
        {tries.data?.length === 0 ? <p className="text-furrow">{t.none}</p> : null}
        {tries.data && tries.data.length > 0 ? (
          <ul className="divide-y divide-furrow/40 border-y border-furrow/40">
            {tries.data.map((item) => (
              <TryRow
                key={item.key}
                item={item}
                onTried={() => {
                  setTried(true);
                  balance.reload();
                }}
              />
            ))}
          </ul>
        ) : null}
      </LoadState>

      <footer className="space-y-1">
        <p className="max-w-prose">{fill(t.how, { network })}</p>
        <p className="flex flex-wrap gap-x-6">
          {explorer ? (
            <a href={explorer} className="inline-flex min-h-11 items-center underline">
              {t.contract}
            </a>
          ) : null}
          <Link href="/proposals" className="inline-flex min-h-11 items-center underline">
            {t.proposals}
          </Link>
        </p>
      </footer>
    </div>
  );
}

type Outcome = { code: number | null } | { error: unknown };

function TryRow({ item, onTried }: { item: Try; onTried: () => void }) {
  const api = useApi();
  const { assetCode, assetDecimals } = appConfig();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const { key, attempt, proposal, status } = item;
  const id = `${attempt.id}`;

  async function run() {
    setBusy(true);
    setOutcome(null);
    try {
      setOutcome({ code: await api.refusal(attempt) });
      onTried();
    } catch (error) {
      setOutcome({ error });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="grid gap-x-8 gap-y-4 py-6 md:grid-cols-[1fr_auto] md:items-center">
      <div className="space-y-1">
        <h2 id={`try-${key}`} className="figures text-h2 font-semibold">
          {t[key]}
        </h2>
        <p className="max-w-prose text-furrow">
          {key === "stranger"
            ? fill(t.strangerBody, { id })
            : fill(t.proposalBody, {
                id,
                summary: kindSummary(proposal.kind, { code: assetCode, decimals: assetDecimals }),
                status: statusLabel(status),
                turnout: fill(messages.proposals.turnout, {
                  cast: proposal.yes + proposal.no,
                  eligible: proposal.eligible,
                }),
              })}
        </p>
      </div>
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        aria-describedby={`try-${key}`}
        className="min-h-11 justify-self-start rounded bg-field px-5 font-bold text-on-field hover:brightness-110 disabled:opacity-70 md:min-w-32"
      >
        {outcome ? t.again : t.go}
      </button>
      <div aria-live="polite" className="empty:hidden md:col-span-2">
        {busy ? <p className="text-furrow">{t.trying}</p> : null}
        {outcome ? <Result outcome={outcome} item={item} /> : null}
      </div>
    </li>
  );
}

function Result({ outcome, item }: { outcome: Outcome; item: Try }) {
  if ("error" in outcome) return <p className="text-clay">{errorText(outcome.error)}</p>;
  if (outcome.code === null) return <p className="font-bold text-harvest">{t.allowed}</p>;
  const name = errorName(outcome.code);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <strong className="stamp figures rounded-sm border-3 border-clay px-3 py-1 text-h1 text-clay">{t.refused}</strong>
      <div className="min-w-0 flex-1 basis-64">
        <p>{name === "NotMember" ? t.strangerRefused : errorMessage(outcome.code)}</p>
        <p className="text-small text-furrow">
          {fill(t.call, { call: item.attempt.call, id: `${item.attempt.id}`, error: name ?? "Unknown" })}
        </p>
      </div>
    </div>
  );
}
