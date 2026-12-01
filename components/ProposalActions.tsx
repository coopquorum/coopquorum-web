"use client";

import { useState } from "react";
import { TxStatus } from "@/components/TxStatus";
import { appConfig } from "@/lib/config";
import { formatDuration, formatMoney, shortAddress } from "@/lib/format";
import { fill } from "@/lib/present";
import { useApi } from "@/lib/treasury-context";
import type { Proposal, ProposalStatus } from "@/lib/treasury";
import { useAsync } from "@/lib/use-async";
import { useTx } from "@/lib/use-tx";
import { useWallet } from "@/lib/wallet";
import messages from "@/messages/en.json";

const t = messages.actions;

const primary = "min-h-11 rounded px-4 font-bold disabled:opacity-50";

/**
 * Vote, cancel and execute, each shown only when it would succeed for the
 * connected wallet. `onChange` reloads the proposal after a write.
 */
export function ProposalActions({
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
  const api = useApi();
  const { address, signer } = useWallet();
  const { assetCode: code, assetDecimals: decimals } = appConfig();
  const tx = useTx();
  const [confirming, setConfirming] = useState(false);

  const me = useAsync(
    async () => {
      const [member, voted] = await Promise.all([api.isMember(address!), api.hasVoted(id, address!)]);
      return { member, voted };
    },
    [api, id, address, status, p.yes, p.no],
    address !== null,
  );

  if (status !== "Voting" && status !== "Passed") return null;

  const act = async (write: () => Promise<unknown>) => {
    const ok = await tx.run(write);
    if (ok !== undefined) {
      setConfirming(false);
      me.reload();
      onChange();
    }
  };

  const ready = address && signer && me.data;
  const canVote = status === "Voting" && ready && me.data!.member && !me.data!.voted;
  const canCancel = status === "Voting" && ready && address === p.proposer;
  const executable = status === "Passed" && now >= p.executableAt;
  const executeLabel =
    p.kind.type === "Payment"
      ? fill(t.executePayment, { amount: formatMoney(p.kind.amount, decimals, code), to: shortAddress(p.kind.to) })
      : t.execute;

  return (
    <section aria-labelledby="actions-title" className="space-y-3 rounded border border-furrow/40 p-4 md:p-6">
      <h2 id="actions-title" className="figures text-h2 font-semibold">
        {t.title}
      </h2>

      {!address ? <p>{messages.wallet.needed}</p> : null}
      {status === "Voting" && ready && !me.data!.member ? <p>{messages.wallet.notMember}</p> : null}
      {status === "Voting" && ready && me.data!.voted ? <p>{t.voted}</p> : null}

      {canVote ? (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={tx.pending}
            onClick={() => act(() => api.vote(signer!, id, true))}
            className={`${primary} bg-field text-on-field`}
          >
            {t.voteYes}
          </button>
          <button
            type="button"
            disabled={tx.pending}
            onClick={() => act(() => api.vote(signer!, id, false))}
            className={`${primary} border-2 border-clay text-clay`}
          >
            {t.voteNo}
          </button>
        </div>
      ) : null}

      {status === "Passed" && !executable ? (
        <p>{fill(t.notYet, { left: formatDuration(Number(p.executableAt - now)) })}</p>
      ) : null}
      {executable && signer ? (
        <button
          type="button"
          disabled={tx.pending}
          onClick={() => act(() => api.execute(signer, id))}
          className={`${primary} bg-field text-on-field`}
        >
          {executeLabel}
        </button>
      ) : null}

      {canCancel ? (
        <div className="space-y-2 border-t border-furrow/30 pt-3">
          {confirming ? <p>{fill(t.confirmCancel, { id: `${id}` })}</p> : null}
          <button
            type="button"
            disabled={tx.pending}
            onClick={() => (confirming ? act(() => api.cancel(signer!, id)) : setConfirming(true))}
            className={`${primary} border border-furrow`}
          >
            {t.cancel}
          </button>
        </div>
      ) : null}

      <TxStatus state={tx.state} />
    </section>
  );
}
