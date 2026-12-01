import { errorText } from "@/lib/present";
import type { TxState } from "@/lib/use-tx";
import messages from "@/messages/en.json";

/** What happened to the last write, announced to screen readers. */
export function TxStatus({ state, done = messages.tx.done }: { state: TxState; done?: string }) {
  return (
    <div aria-live="polite" className="min-h-6 text-small">
      {state.status === "pending" ? <p className="text-furrow">{messages.tx.pending}</p> : null}
      {state.status === "done" ? <p className="text-field">{done}</p> : null}
      {state.status === "error" ? (
        <p role="alert" className="text-clay">
          {errorText(state.error)}
        </p>
      ) : null}
    </div>
  );
}
