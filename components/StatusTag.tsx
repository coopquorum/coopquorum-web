import { statusLabel, statusTone } from "@/lib/present";
import type { ProposalStatus } from "@/lib/treasury";

const TONE = {
  harvest: "border-harvest text-harvest",
  field: "border-field text-field",
  clay: "border-clay text-clay",
  furrow: "border-furrow text-furrow",
} as const;

/** A status as a word and a colour, never colour alone. */
export function StatusTag({ status }: { status: ProposalStatus }) {
  return (
    <span className={`inline-block rounded-sm border px-2 py-0.5 text-small font-bold ${TONE[statusTone(status)]}`}>
      {statusLabel(status)}
    </span>
  );
}
