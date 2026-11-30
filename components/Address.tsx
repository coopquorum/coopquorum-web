"use client";

import { useState } from "react";
import { shortAddress } from "@/lib/format";
import messages from "@/messages/en.json";

/** `GABC…WXYZ`, the full address in `title`, and a copy button. */
export function Address({ value, copy = true }: { value: string; copy?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="inline-flex items-center gap-1">
      <span title={value} className="font-mono text-small">
        {shortAddress(value)}
      </span>
      {copy ? (
        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 items-center justify-center text-small text-furrow underline"
          aria-label={`${messages.common.copy} ${value}`}
          onClick={() => {
            void navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? messages.common.copied : messages.common.copyShort}
        </button>
      ) : null}
    </span>
  );
}
