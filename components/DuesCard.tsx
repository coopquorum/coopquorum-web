"use client";

import { useState } from "react";
import { Money } from "@/components/Money";
import { TxStatus } from "@/components/TxStatus";
import { appConfig } from "@/lib/config";
import { AmountInputError, formatMoney, parseAmount } from "@/lib/format";
import { fill } from "@/lib/present";
import { useApi } from "@/lib/treasury-context";
import { useAsync } from "@/lib/use-async";
import { useTx } from "@/lib/use-tx";
import { useWallet } from "@/lib/wallet";
import messages from "@/messages/en.json";

const t = messages.dues;

/** "You have paid X in dues" and a pay form, for a connected member. */
export function DuesCard({ onPaid }: { onPaid: () => void }) {
  const api = useApi();
  const { address, signer } = useWallet();
  const { assetCode: code, assetDecimals: decimals } = appConfig();
  const [input, setInput] = useState("");
  const tx = useTx();

  const me = useAsync(
    async () => {
      const [member, dues] = await Promise.all([api.isMember(address!), api.duesPaid(address!)]);
      return { member, dues };
    },
    [api, address],
    address !== null,
  );

  if (!address || !signer) return null;

  let amount: bigint | null = null;
  let invalid = false;
  if (input.trim()) {
    try {
      amount = parseAmount(input, decimals);
      if (amount <= 0n) invalid = true;
    } catch (e) {
      if (!(e instanceof AmountInputError)) throw e;
      invalid = true;
    }
  }

  return (
    <section aria-labelledby="dues-title" className="space-y-3 rounded border border-furrow/40 p-4 md:p-6">
      <h2 id="dues-title" className="figures text-h2 font-semibold">
        {t.title}
      </h2>
      {me.data && !me.data.member ? <p>{messages.wallet.notMember}</p> : null}
      {me.data?.member ? (
        <>
          <p>
            {t.paid.split("{amount}")[0]}
            <Money units={me.data.dues} className="font-semibold" />
            {t.paid.split("{amount}")[1]}
          </p>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (amount === null || invalid) return;
              const done = await tx.run(() => api.payDues(signer, amount));
              if (done) {
                setInput("");
                me.reload();
                onPaid();
              }
            }}
          >
            <label className="space-y-1">
              <span className="block font-bold">{fill(t.amount, { code })}</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  tx.reset();
                }}
                aria-invalid={invalid}
                aria-describedby={invalid ? "dues-invalid" : undefined}
                className="block min-h-11 w-40 rounded-sm border border-furrow bg-millet px-3"
              />
            </label>
            <button
              type="submit"
              disabled={amount === null || invalid || tx.pending}
              className="min-h-11 rounded bg-field px-4 font-bold text-on-field disabled:opacity-50"
            >
              {amount !== null && !invalid ? fill(t.pay, { amount: formatMoney(amount, decimals, code) }) : t.payEmpty}
            </button>
          </form>
          {invalid ? (
            <p id="dues-invalid" className="text-small text-clay">
              {fill(t.invalid, { decimals })}
            </p>
          ) : null}
          <TxStatus state={tx.state} />
        </>
      ) : null}
    </section>
  );
}
