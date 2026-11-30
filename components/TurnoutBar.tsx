import { fill } from "@/lib/present";
import messages from "@/messages/en.json";

/**
 * Votes cast against eligible members, with a tick at the quorum. The numbers
 * are also written out, so the bar is never the only way to read them.
 */
export function TurnoutBar({
  yes,
  no,
  eligible,
  quorumBps,
}: {
  yes: number;
  no: number;
  eligible: number;
  quorumBps: number;
}) {
  const cast = yes + no;
  const pct = (n: number) => (eligible === 0 ? 0 : Math.min(100, (n / eligible) * 100));
  const needed = Math.ceil((quorumBps * eligible) / 10_000);
  return (
    <div className="space-y-1">
      <div className="relative h-3 overflow-hidden rounded-sm bg-husk" aria-hidden="true">
        <div className="absolute inset-y-0 left-0 bg-field" style={{ width: `${pct(yes)}%` }} />
        <div className="absolute inset-y-0 bg-clay" style={{ left: `${pct(yes)}%`, width: `${pct(no)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-soil" style={{ left: `${(quorumBps / 100).toFixed(2)}%` }} />
      </div>
      <p className="text-small text-furrow">
        {fill(messages.proposals.turnout, { cast, eligible })} · {fill(messages.proposals.yesNo, { yes, no })} ·{" "}
        {fill(messages.proposals.quorumMark, { needed })}
      </p>
    </div>
  );
}
