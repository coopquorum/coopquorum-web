"use client";

import { useState } from "react";
import { LoadState } from "@/components/LoadState";
import { TxStatus } from "@/components/TxStatus";
import { fill } from "@/lib/present";
import { PhoneHashError, type PhoneHashResult } from "@/lib/services";
import { useServices } from "@/lib/treasury-context";
import { useAsync } from "@/lib/use-async";
import { useTx } from "@/lib/use-tx";
import { useWallet } from "@/lib/wallet";
import messages from "@/messages/en.json";

const t = messages.onboarding;

const FAILURES = {
  unauthorized: t.badCode,
  invalid_phone: t.badPhone,
  rate_limited: t.rateLimited,
  unavailable: t.unavailable,
} as const;

const input = "block min-h-11 w-full rounded-sm border border-furrow bg-millet px-3";

/**
 * The onboarding-day helper (docs/SCREENS.md). The onboarding code and the
 * phone number live only in this component's state: never in storage, a URL
 * or a log, and they are gone when the page closes.
 */
export function Onboarding() {
  const { api, phone: hasher } = useServices();
  const { address, signer } = useWallet();
  const [code, setCode] = useState("");
  const [number, setNumber] = useState("");
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<PhoneHashResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const tx = useTx();

  const me = useAsync(
    async () => {
      const [member, hasPhone] = await Promise.all([api.isMember(address!), api.hasPhone(address!)]);
      return { member, hasPhone };
    },
    [api, address],
    address !== null,
  );

  if (!address || !signer) return <p>{messages.wallet.needed}</p>;

  return (
    <LoadState loading={me.loading && !me.data} error={me.error} reload={me.reload}>
      {me.data && !me.data.member ? <p role="alert">{messages.wallet.notMember}</p> : null}
      {me.data?.member ? (
        <div className="space-y-6">
          {me.data.hasPhone ? <p className="rounded bg-husk p-3">{t.hasPhone}</p> : null}

          {!result ? (
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setProblem(null);
                setMessage(null);
                setChecking(true);
                try {
                  setResult(await hasher.hash(number.trim(), code.trim()));
                } catch (err) {
                  setProblem(err instanceof PhoneHashError ? FAILURES[err.reason] : t.unavailable);
                } finally {
                  setChecking(false);
                }
              }}
            >
              <label className="block space-y-1">
                <span className="block font-bold">{t.code}</span>
                <input
                  type="password"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoComplete="off"
                  aria-describedby="code-hint"
                  className={input}
                />
              </label>
              <p id="code-hint" className="-mt-3 text-small text-furrow">
                {t.codeHint}
              </p>
              <label className="block space-y-1">
                <span className="block font-bold">{t.phone}</span>
                <input
                  type="tel"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  autoComplete="off"
                  placeholder="+234 803 123 4567"
                  className={input}
                />
              </label>
              {problem ? (
                <p role="alert" className="text-clay">
                  {problem}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={checking || !code.trim() || !number.trim()}
                className="min-h-11 rounded bg-field px-4 font-bold text-on-field disabled:opacity-50"
              >
                {checking ? messages.common.loading : t.check}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-h2">{fill(t.confirm, { last4: result.last4 })}</p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={tx.pending}
                  className="min-h-11 rounded bg-field px-4 font-bold text-on-field disabled:opacity-50"
                  onClick={async () => {
                    const done = await tx.run(() => api.registerPhone(signer, result.phoneHash));
                    if (done) {
                      setMessage(fill(t.registered, { last4: result.last4 }));
                      setResult(null);
                      setNumber("");
                      tx.reset();
                      me.reload();
                    }
                  }}
                >
                  {fill(t.register, { last4: result.last4 })}
                </button>
                <button
                  type="button"
                  disabled={tx.pending}
                  onClick={() => {
                    setResult(null);
                    tx.reset();
                  }}
                  className="min-h-11 rounded border border-furrow px-4"
                >
                  {messages.create.edit}
                </button>
              </div>
              <TxStatus state={tx.state} />
            </div>
          )}

          {message ? (
            <p role="status" className="font-bold text-field">
              {message}
            </p>
          ) : null}

          {me.data.hasPhone && !result ? (
            <div className="space-y-2 border-t border-furrow/30 pt-4">
              <button
                type="button"
                disabled={tx.pending}
                className="min-h-11 rounded border border-clay px-4 font-bold text-clay disabled:opacity-50"
                onClick={async () => {
                  const done = await tx.run(() => api.unregisterPhone(signer));
                  if (done) {
                    setMessage(t.unregistered);
                    tx.reset();
                    me.reload();
                  }
                }}
              >
                {t.unregister}
              </button>
              <p className="text-small text-furrow">{t.unregisterHint}</p>
              <TxStatus state={tx.state} />
            </div>
          ) : null}
        </div>
      ) : null}
    </LoadState>
  );
}
