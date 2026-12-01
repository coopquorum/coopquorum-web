"use client";

import { useState } from "react";
import { shortAddress } from "@/lib/format";
import { fill } from "@/lib/present";
import { MOCK_OUTSIDER, useWallet } from "@/lib/wallet";
import messages from "@/messages/en.json";

const t = messages.wallet;

/** Connect / disconnect in the header. The mock build lists test accounts. */
export function WalletButton() {
  const w = useWallet();
  const [open, setOpen] = useState(false);

  if (w.address) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-mono text-small" title={w.address} aria-label={fill(t.connectedAs, { address: w.address })}>
          {shortAddress(w.address)}
        </span>
        <button type="button" onClick={w.disconnect} className="min-h-11 rounded border border-furrow px-3 text-small">
          {t.disconnect}
        </button>
      </div>
    );
  }

  if (!w.ready) {
    return (
      <button type="button" disabled className="min-h-11 rounded bg-field px-3 font-bold text-on-field opacity-60">
        {t.connect}
      </button>
    );
  }

  if (w.mockAccounts) {
    return (
      <div className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="min-h-11 rounded bg-field px-3 font-bold text-on-field"
        >
          {t.connect}
        </button>
        {open ? (
          <div className="absolute right-0 z-10 mt-1 w-64 space-y-1 rounded border border-furrow bg-millet p-2 shadow">
            <p className="text-small font-bold">{t.mockTitle}</p>
            <p className="text-small text-furrow">{t.mockHint}</p>
            <ul>
              {w.mockAccounts.map((a, i) => (
                <li key={a}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between rounded px-2 text-left hover:bg-husk"
                    onClick={() => {
                      w.connectAs(a);
                      setOpen(false);
                    }}
                  >
                    <span>{a === MOCK_OUTSIDER ? t.mockOutsider : fill(t.mockMember, { n: i + 1 })}</span>
                    <span className="font-mono text-small">{shortAddress(a)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={() => void w.connect()}
        disabled={w.connecting}
        className="min-h-11 rounded bg-field px-3 font-bold text-on-field disabled:opacity-60"
      >
        {w.connecting ? t.connecting : t.connect}
      </button>
      {w.error ? (
        <p role="alert" className="text-small text-clay">
          {t.failed}
        </p>
      ) : null}
    </div>
  );
}
