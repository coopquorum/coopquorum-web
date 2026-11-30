import messages from "@/messages/en.json";
import { errorText } from "@/lib/present";

/** Loading and error states for a section; renders children once loaded. */
export function LoadState({
  loading,
  error,
  reload,
  children,
}: {
  loading: boolean;
  error: unknown;
  reload?: () => void;
  children?: React.ReactNode;
}) {
  if (error !== undefined && error !== null) {
    return (
      <div role="alert" className="space-y-3 rounded border border-clay p-4">
        <p className="text-clay">{errorText(error)}</p>
        {reload ? (
          <button type="button" onClick={reload} className="min-h-11 rounded border border-furrow px-4 font-bold">
            {messages.common.retry}
          </button>
        ) : null}
      </div>
    );
  }
  if (loading) {
    return (
      <p aria-live="polite" className="text-furrow">
        {messages.common.loading}
      </p>
    );
  }
  return <>{children}</>;
}
