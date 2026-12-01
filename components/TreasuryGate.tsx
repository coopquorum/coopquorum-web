"use client";

import { useTreasury } from "@/lib/treasury-context";
import messages from "@/messages/en.json";

/**
 * Renders children once the treasury API is ready; explains a setup problem.
 * `placeholder` is shown while it loads (and in the server HTML); give one the
 * size of the loaded content so the page does not move.
 */
export function TreasuryGate({ children, placeholder }: { children: React.ReactNode; placeholder?: React.ReactNode }) {
  const { services, error } = useTreasury();
  if (error) {
    return (
      <p role="alert" className="rounded border border-clay p-4 text-clay">
        {messages.common.notConfigured}
      </p>
    );
  }
  if (!services) {
    if (placeholder !== undefined) return <>{placeholder}</>;
    return (
      <p aria-live="polite" className="text-furrow">
        {messages.common.loading}
      </p>
    );
  }
  return <>{children}</>;
}
