"use client";

import { useTreasury } from "@/lib/treasury-context";
import messages from "@/messages/en.json";

/** Renders children once the treasury API is ready; explains a setup problem. */
export function TreasuryGate({ children }: { children: React.ReactNode }) {
  const { services, error } = useTreasury();
  if (error) {
    return (
      <p role="alert" className="rounded border border-clay p-4 text-clay">
        {messages.common.notConfigured}
      </p>
    );
  }
  if (!services) {
    return (
      <p aria-live="polite" className="text-furrow">
        {messages.common.loading}
      </p>
    );
  }
  return <>{children}</>;
}
