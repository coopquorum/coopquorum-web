"use client";

import { useState } from "react";
import { Address } from "@/components/Address";
import { LoadState } from "@/components/LoadState";
import { Money } from "@/components/Money";
import { mapLimit } from "@/lib/pool";
import { fill } from "@/lib/present";
import { useApi } from "@/lib/treasury-context";
import { useAsync } from "@/lib/use-async";
import messages from "@/messages/en.json";

const t = messages.members;

export function MemberList() {
  const api = useApi();
  const [query, setQuery] = useState("");

  const list = useAsync(async () => {
    const members = await api.members();
    return mapLimit(members, 6, async (address) => {
      const [dues, phone] = await Promise.all([api.duesPaid(address), api.hasPhone(address)]);
      return { address, dues, phone };
    });
  }, [api]);

  const q = query.trim().toUpperCase();
  const shown = (list.data ?? []).filter((m) => m.address.includes(q));

  return (
    <div className="space-y-4">
      <label className="block space-y-1">
        <span className="font-bold">{t.search}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="block min-h-11 w-full rounded-sm border border-furrow bg-millet px-3 font-mono"
        />
      </label>
      <LoadState loading={list.loading && !list.data} error={list.error} reload={list.reload}>
        <p className="text-small text-furrow" aria-live="polite">
          {fill(t.count, { shown: shown.length, total: list.data?.length ?? 0 })}
        </p>
        {list.data && shown.length === 0 ? <p>{t.none}</p> : null}
        <table className="w-full border-collapse text-left">
          <thead className="text-small text-furrow">
            <tr>
              <th scope="col" className="py-2 font-normal">
                {messages.nav.members}
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                {t.dues}
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                {t.sms}
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.address} className="border-t border-furrow/30">
                <td className="py-1">
                  <Address value={m.address} />
                </td>
                <td className="py-1 text-right">
                  <Money units={m.dues} />
                </td>
                <td className="py-1 text-right text-small">{m.phone ? t.smsYes : t.smsNo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </LoadState>
    </div>
  );
}
